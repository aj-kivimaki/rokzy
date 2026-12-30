import type { DeliveryState, DeliveryStore } from './deliveryStore';
import type { EmailKind, Logger } from './log';

/**
 * Retention clean-up for delivery records (`delivery/<id>/<kind>` in Netlify Blobs).
 *
 * Once a submission's pending copy is gone, its delivery records are no longer used for
 * retries; they only stop a late duplicate `submission-created` event from sending the
 * same email again. That protection is not needed for long, so a record is deleted
 * once it has not changed for `DELIVERY_RETENTION_MS`, and only if no pending copy of
 * its submission exists. Pending copies are never deleted here: the submission and
 * retry functions own them (see README).
 *
 * Anything that cannot be evaluated safely (a malformed record, an unreadable pending
 * copy, a storage error) is left untouched and looked at again in the next run.
 */

/** A delivery record is kept for at least this long after its last change. */
export const DELIVERY_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
/**
 * Scheduled functions have a 30-second execution limit. No new submission is started
 * after this much time; the rest wait for the next run.
 */
export const CLEANUP_TIME_BUDGET_MS = 20 * 1000;
/** Submissions checked in parallel. Small: the run is not time-critical. */
const CONCURRENCY = 4;

export interface CleanupDeps {
  store: DeliveryStore;
  logger: Logger;
  now?: () => Date;
}

export interface CleanupOptions {
  /** Latest time, from the start of the run, at which a new submission may be checked. */
  budgetMs?: number;
  /** Wall clock in ms. Injectable for tests; independent of `deps.now`. */
  clock?: () => number;
}

export interface CleanupResult {
  /** Delivery records deleted. */
  deleted: number;
  /** Submissions not checked because the time budget ran out. */
  deferred: number;
}

const STATES: readonly DeliveryState[] = ['sending', 'sent', 'failed', 'abandoned'];
/** The exact format `Date.prototype.toISOString` writes. */
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

/**
 * Time since the record's last change in ms, or null if the record does not have the
 * shape the delivery logic writes (then it cannot be evaluated and is kept).
 */
function recordAge(value: unknown, now: Date): number | null {
  if (!value || typeof value !== 'object') return null;
  const { state, attempts, updatedAt } = value as Record<string, unknown>;
  if (!STATES.includes(state as DeliveryState)) return null;
  if (typeof attempts !== 'number' || !Number.isInteger(attempts) || attempts < 0) return null;
  if (typeof updatedAt !== 'string' || !ISO_TIMESTAMP.test(updatedAt)) return null;
  const updated = Date.parse(updatedAt);
  if (Number.isNaN(updated)) return null;
  // `Date.parse` rolls impossible dates over (2024-02-30 → 2024-03-01); only a
  // timestamp that round-trips unchanged is one the delivery logic wrote.
  if (new Date(updated).toISOString() !== updatedAt) return null;
  return now.getTime() - updated;
}

const errorCode = (error: unknown) => (error instanceof Error ? error.name : 'unknown');

/**
 * Checks one submission's delivery records and deletes those past retention. The
 * pending copy is looked up last, directly before deleting, to keep the window in which
 * a new pending copy could appear unseen as short as possible.
 */
async function cleanSubmission(
  id: string,
  kinds: EmailKind[],
  deps: CleanupDeps,
  now: Date,
): Promise<number> {
  const { store, logger } = deps;
  const expired: EmailKind[] = [];
  for (const kind of kinds) {
    try {
      const entry = await store.getDelivery(id, kind);
      if (!entry) continue; // Deleted since it was listed.
      const age = recordAge(entry.value, now);
      if (age === null) {
        logger.warn('cleanup.record_malformed', { submission: id, kind });
      } else if (age > DELIVERY_RETENTION_MS) {
        expired.push(kind);
      }
    } catch (error) {
      // Unreadable (e.g. invalid JSON or a storage error): kept as it is.
      logger.error('cleanup.processing_error', { submission: id, kind, code: errorCode(error) });
    }
  }
  if (expired.length === 0) return 0;

  try {
    // Still pending: retries may need these records, however old they are.
    if (await store.getPending(id)) return 0;
  } catch (error) {
    // Whether a pending copy exists is unknown, so nothing is deleted.
    logger.error('cleanup.processing_error', { submission: id, code: errorCode(error) });
    return 0;
  }

  let deleted = 0;
  for (const kind of expired) {
    try {
      await store.deleteDelivery(id, kind);
      deleted += 1;
      logger.info('cleanup.record_deleted', { submission: id, kind });
    } catch (error) {
      logger.error('cleanup.processing_error', { submission: id, kind, code: errorCode(error) });
    }
  }
  return deleted;
}

/**
 * Deletes delivery records that are past retention and whose submission has no pending
 * copy. Never writes or deletes pending copies, never sends email and never loads the
 * email configuration. Throws only if the records cannot be listed at all.
 */
export async function cleanupDeliveryRecords(
  deps: CleanupDeps,
  { budgetMs = CLEANUP_TIME_BUDGET_MS, clock = Date.now }: CleanupOptions = {},
): Promise<CleanupResult> {
  const { store, logger } = deps;
  const now = deps.now?.() ?? new Date();
  const startedAt = clock();
  const outOfTime = () => clock() - startedAt >= budgetMs;

  const bySubmission = new Map<string, EmailKind[]>();
  for (const { id, kind } of await store.listDeliveryKeys()) {
    bySubmission.set(id, [...(bySubmission.get(id) ?? []), kind]);
  }
  const ids = [...bySubmission.keys()];

  const result: CleanupResult = { deleted: 0, deferred: 0 };
  let next = 0;
  const worker = async () => {
    while (next < ids.length && !outOfTime()) {
      const id = ids[next++]!;
      // Not `result.deleted += await …`: that reads the total before the await and
      // would drop counts from the other workers.
      const deleted = await cleanSubmission(id, bySubmission.get(id)!, deps, now);
      result.deleted += deleted;
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker));

  result.deferred = ids.length - next;
  if (result.deferred > 0) logger.warn('cleanup.budget_exhausted', { count: result.deferred });
  logger.info('cleanup.finished', { count: result.deleted });
  return result;
}
