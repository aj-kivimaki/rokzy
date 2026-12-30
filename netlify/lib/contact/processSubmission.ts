import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  CONTACT_FORM_NAME,
  contactSubmissionSchema,
  HONEYPOT_FIELD,
  type ContactSubmission,
} from '../../../src/features/contact/contactSchema';
import { ConfigError, type EmailConfig } from './config';
import type { DeliveryRecord, DeliveryStore, PendingRecord } from './deliveryStore';
import { EmailSendError, type EmailMessage, type EmailProvider } from './emailProvider';
import type { EmailKind, Logger } from './log';
import { renderConfirmationEmail, renderNotificationEmail } from './templates/emails';

/** Send attempts per email (first try + scheduled retries) before giving up. */
export const MAX_ATTEMPTS = 5;
/**
 * How long a `sending` claim blocks other invocations. Longer than one send can take,
 * so only a crashed or timed-out invocation's claim ever expires.
 */
export const LEASE_MS = 2 * 60 * 1000;
/** Pending submissions older than this are no longer retried automatically. */
export const PENDING_MAX_AGE_MS = 72 * 60 * 60 * 1000;
/**
 * Scheduled functions have a 30-second execution limit. No new submission is started
 * after this much time, so a run is never killed mid-send (which would leave stale
 * claims and risk duplicates). The rest wait for the next run.
 */
export const RETRY_TIME_BUDGET_MS = 20 * 1000;

export const EMAIL_KINDS: readonly EmailKind[] = ['notification', 'confirmation'];

/**
 * - `sent`: accepted by the provider in this invocation
 * - `already-sent`: accepted earlier (duplicate event or retry)
 * - `in-progress`: another invocation holds (or took over) the claim
 * - `failed`: this attempt failed; will be retried
 * - `unrecorded`: accepted by the provider, but recording that failed. The claim
 *   stays `sending`, so the email is resent once its lease expires (at-least-once).
 * - `abandoned`: attempts exhausted; needs manual follow-up
 */
export type DeliveryOutcome =
  'sent' | 'already-sent' | 'in-progress' | 'failed' | 'unrecorded' | 'abandoned';

export interface DeliveryDeps {
  store: DeliveryStore;
  /** Loads configuration and the provider. Throws `ConfigError` when misconfigured. */
  email: () => { config: EmailConfig; provider: EmailProvider };
  logger: Logger;
  now?: () => Date;
}

/** `etag`: ETag of the claim record, so only this claim's owner can finish it. */
type Claim =
  { claimed: true; attempt: number; etag: string } | { claimed: false; outcome: DeliveryOutcome };

const leaseActive = (record: DeliveryRecord, now: Date) =>
  record.state === 'sending' &&
  record.leaseUntil !== undefined &&
  Date.parse(record.leaseUntil) > now.getTime();

async function claimDelivery(
  store: DeliveryStore,
  id: string,
  kind: EmailKind,
  now: Date,
  logger: Logger,
): Promise<Claim> {
  const sending = (attempts: number): DeliveryRecord => ({
    state: 'sending',
    attempts,
    updatedAt: now.toISOString(),
    leaseUntil: new Date(now.getTime() + LEASE_MS).toISOString(),
    claimId: randomUUID(),
  });

  const existing = await store.getDelivery(id, kind);
  if (!existing) {
    const created = await store.createDelivery(id, kind, sending(1));
    return created.modified
      ? { claimed: true, attempt: 1, etag: created.etag }
      : { claimed: false, outcome: 'in-progress' };
  }

  const record = existing.value;
  if (!existing.etag) {
    // Conditional writes need an ETag; without one the email cannot be claimed and
    // stays pending until it expires. Logged so it does not go unnoticed.
    logger.warn('email.claim_missing_etag', { submission: id, kind });
  }
  if (record.state === 'sent') return { claimed: false, outcome: 'already-sent' };
  if (record.state === 'abandoned') return { claimed: false, outcome: 'abandoned' };
  if (record.state === 'sending') {
    if (leaseActive(record, now)) return { claimed: false, outcome: 'in-progress' };
    // The previous invocation stopped mid-send. Brevo may or may not have accepted that
    // email; resending is preferred over losing an enquiry (at-least-once delivery).
    logger.warn('email.lease_expired', { submission: id, kind, attempt: record.attempts });
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    const abandoned = await store.updateDelivery(
      id,
      kind,
      {
        ...record,
        state: 'abandoned',
        leaseUntil: undefined,
        claimId: undefined,
        updatedAt: now.toISOString(),
      },
      existing.etag,
    );
    // Someone else changed the record first; the next run sees what they wrote.
    if (!abandoned.modified) return { claimed: false, outcome: 'in-progress' };
    logger.error('email.abandoned', {
      submission: id,
      kind,
      attempt: record.attempts,
      code: record.lastError,
    });
    return { claimed: false, outcome: 'abandoned' };
  }

  const attempt = record.attempts + 1;
  const updated = await store.updateDelivery(id, kind, sending(attempt), existing.etag);
  return updated.modified
    ? { claimed: true, attempt, etag: updated.etag }
    : { claimed: false, outcome: 'in-progress' };
}

/**
 * Records the result of a send, but only if this invocation still owns the claim.
 * A slower invocation whose lease expired must not overwrite the result of the one that
 * took over (e.g. turn its `sent` back into `failed`, which would cause a resend).
 * Returns false if the claim was lost.
 */
async function finishDelivery(
  store: DeliveryStore,
  id: string,
  kind: EmailKind,
  claim: { attempt: number; etag: string },
  record: DeliveryRecord,
  logger: Logger,
): Promise<boolean> {
  if (!claim.etag) {
    // No ETag to make the write conditional. Recording the result unconditionally is
    // better than leaving the claim to expire, which would resend an accepted email.
    logger.warn('email.claim_missing_etag', { submission: id, kind, attempt: claim.attempt });
    await store.putDelivery(id, kind, record);
    return true;
  }
  const { modified } = await store.updateDelivery(id, kind, record, claim.etag);
  if (!modified) {
    logger.warn('email.claim_lost', { submission: id, kind, attempt: claim.attempt });
  }
  return modified;
}

function buildMessage(
  kind: EmailKind,
  id: string,
  submission: ContactSubmission,
  config: EmailConfig,
): EmailMessage {
  const context = { siteUrl: config.publicSiteUrl, logoUrl: config.logoUrl };
  if (kind === 'notification') {
    const email = renderNotificationEmail(submission, id, context);
    return {
      from: config.from,
      to: { email: config.companyNotificationAddress },
      // Replies go straight to the visitor; the sender stays the site's own address.
      replyTo: { email: submission.email, name: submission.name },
      subject: email.subject,
      html: email.html,
      text: email.text,
      tags: ['contact-notification'],
    };
  }
  const email = renderConfirmationEmail(submission, context);
  return {
    from: config.from,
    to: { email: submission.email, name: submission.name },
    replyTo: { email: config.replyTo, name: config.from.name },
    subject: email.subject,
    html: email.html,
    text: email.text,
    tags: ['contact-confirmation'],
  };
}

async function deliverOne(
  kind: EmailKind,
  id: string,
  submission: ContactSubmission,
  config: EmailConfig,
  provider: EmailProvider,
  deps: DeliveryDeps,
  now: Date,
): Promise<DeliveryOutcome> {
  const { store, logger } = deps;
  const claim = await claimDelivery(store, id, kind, now, logger);
  if (!claim.claimed) {
    logger.info('email.skipped', { submission: id, kind, code: claim.outcome });
    return claim.outcome;
  }

  let messageId: string | null;
  try {
    ({ messageId } = await provider.send(buildMessage(kind, id, submission, config)));
  } catch (error) {
    const sendError = error instanceof EmailSendError ? error : new EmailSendError('unknown');
    const code = sendError.providerCode
      ? `${sendError.code}:${sendError.providerCode}`
      : sendError.code;
    const exhausted = claim.attempt >= MAX_ATTEMPTS;
    try {
      const owned = await finishDelivery(
        store,
        id,
        kind,
        claim,
        {
          state: exhausted ? 'abandoned' : 'failed',
          attempts: claim.attempt,
          updatedAt: new Date().toISOString(),
          lastError: code,
        },
        logger,
      );
      // Another invocation took over; `email.claim_lost` has been logged.
      if (!owned) return 'in-progress';
    } catch (writeError) {
      // The claim stays `sending` and is retried once its lease expires.
      logger.error('email.record_failed', {
        submission: id,
        kind,
        attempt: claim.attempt,
        code: writeError instanceof Error ? writeError.name : 'unknown',
      });
      return 'failed';
    }
    // Logged only once the result is recorded, so `email.abandoned` always means the
    // record really says `abandoned`.
    logger.error(exhausted ? 'email.abandoned' : 'email.failed', {
      submission: id,
      kind,
      code,
      status: sendError.status,
      attempt: claim.attempt,
    });
    return exhausted ? 'abandoned' : 'failed';
  }

  // Marked as sent only after the provider has accepted the message.
  try {
    const owned = await finishDelivery(
      store,
      id,
      kind,
      claim,
      {
        state: 'sent',
        attempts: claim.attempt,
        updatedAt: new Date().toISOString(),
        ...(messageId ? { messageId } : {}),
      },
      logger,
    );
    if (!owned) return 'in-progress';
  } catch (writeError) {
    // Accepted, but not recorded: once the lease expires the email is sent again
    // (at-least-once). The messageId lets an admin match this in Brevo's logs.
    logger.error('email.record_failed', {
      submission: id,
      kind,
      attempt: claim.attempt,
      code: writeError instanceof Error ? writeError.name : 'unknown',
      ...(messageId ? { messageId } : {}),
    });
    return 'unrecorded';
  }
  logger.info('email.sent', {
    submission: id,
    kind,
    attempt: claim.attempt,
    ...(messageId ? { messageId } : {}),
  });
  return 'sent';
}

const FINAL: readonly DeliveryOutcome[] = ['sent', 'already-sent', 'abandoned'];

/**
 * Sends whichever of the two emails has not been accepted yet. Each email has its own
 * durable record, so a failure of one never causes the other to be sent again.
 * Throws `ConfigError` before claiming anything if configuration is invalid.
 */
export async function deliverSubmission(
  id: string,
  submission: ContactSubmission,
  deps: DeliveryDeps,
): Promise<Record<EmailKind, DeliveryOutcome>> {
  const now = deps.now?.() ?? new Date();
  const { config, provider } = deps.email();

  // allSettled: if one email throws (e.g. storage unavailable), the other still runs to
  // completion before this invocation returns, instead of being cut off mid-send.
  const [notification, confirmation] = await Promise.allSettled(
    EMAIL_KINDS.map((kind) => deliverOne(kind, id, submission, config, provider, deps, now)),
  );
  if (notification!.status === 'rejected') throw notification!.reason;
  if (confirmation!.status === 'rejected') throw confirmation!.reason;
  const outcomes = { notification: notification!.value, confirmation: confirmation!.value };

  if (FINAL.includes(outcomes.notification) && FINAL.includes(outcomes.confirmation)) {
    await deps.store.deletePending(id);
  }
  return outcomes;
}

// --- `submission-created` event -------------------------------------------------------

/**
 * Body of the `submission-created` event. Only the fields used here are declared;
 * Netlify includes more (e.g. `human_fields`, `created_at`), which are ignored.
 */
const eventSchema = z.object({
  payload: z.object({
    id: z.string().optional(),
    form_name: z.string().optional(),
    data: z.record(z.string(), z.unknown()),
  }),
});

const SAFE_ID = /^[A-Za-z0-9_-]{1,100}$/;

/**
 * Stable key for deduplication. Normally Netlify's submission id. If an event ever
 * lacks a usable id, a hash of the submitted fields is used instead, so retries of the
 * same event are still deduplicated (identical repeat submissions are treated as one).
 */
function submissionKey(rawId: string | undefined, submission: ContactSubmission): string {
  if (rawId && SAFE_ID.test(rawId)) return rawId;
  const digest = createHash('sha256').update(JSON.stringify(submission)).digest('hex');
  return `sha256-${digest.slice(0, 40)}`;
}

export interface EventResult {
  /** HTTP status for the function response. Non-2xx signals failure to Netlify. */
  status: number;
}

/**
 * Handles one verified Netlify Forms submission. Invalid or irrelevant events return
 * 200 (retrying cannot fix them); delivery or configuration failures return 500.
 * The original submission always remains in Netlify Forms.
 */
export async function handleSubmissionEvent(
  body: unknown,
  deps: DeliveryDeps,
): Promise<EventResult> {
  const { logger } = deps;
  const event = eventSchema.safeParse(body);
  if (!event.success) {
    logger.error('submission.malformed_event');
    return { status: 200 };
  }

  const { payload } = event.data;
  if (payload.form_name !== undefined && payload.form_name !== CONTACT_FORM_NAME) {
    logger.info('submission.ignored_form');
    return { status: 200 };
  }

  const honeypot = payload.data[HONEYPOT_FIELD];
  if (typeof honeypot === 'string' && honeypot.trim() !== '') {
    logger.warn('submission.honeypot', { submission: payload.id });
    return { status: 200 };
  }

  const parsed = contactSubmissionSchema.safeParse(payload.data);
  if (!parsed.success) {
    // Field names only; never the submitted values.
    const fields = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    logger.error('submission.invalid', { submission: payload.id, fields });
    return { status: 200 };
  }

  const submission = parsed.data;
  const id = submissionKey(payload.id, submission);
  if (id !== payload.id) logger.warn('submission.missing_id', { submission: id });

  try {
    // Persist first, so the scheduled retry can complete delivery even if this
    // invocation fails or times out part-way.
    await deps.store.savePendingIfNew(id, {
      receivedAt: (deps.now?.() ?? new Date()).toISOString(),
      submission,
    });
    const outcomes = await deliverSubmission(id, submission, deps);
    const failed = Object.values(outcomes).some(
      (outcome) => outcome === 'failed' || outcome === 'unrecorded',
    );
    return { status: failed ? 500 : 200 };
  } catch (error) {
    if (error instanceof ConfigError) {
      logger.error('email.config_invalid', { submission: id, variables: error.variables });
    } else {
      logger.error('submission.processing_error', {
        submission: id,
        code: error instanceof Error ? error.name : 'unknown',
      });
    }
    return { status: 500 };
  }
}

// --- Scheduled retry ------------------------------------------------------------------

export interface RetryResult {
  processed: number;
  completed: number;
  expired: number;
  /**
   * Pending submissions left untouched for the next run: the time budget ran out, the
   * email configuration is invalid, or the stored copy could not be read.
   */
  deferred: number;
}

/**
 * Marks every email of an expired submission that is not final as `abandoned`, with
 * conditional writes. Returns false if any email could not be finalised now: an
 * invocation still holds an active claim, or another writer changed the record first.
 * The submission is then kept and looked at again in the next run. A record read
 * without an ETag is never overwritten: it is left as is and reported with
 * `email.expired_record_unchanged` instead of `email.abandoned`.
 */
async function expireSubmission(
  store: DeliveryStore,
  id: string,
  now: Date,
  logger: Logger,
): Promise<boolean> {
  let complete = true;
  for (const kind of EMAIL_KINDS) {
    const existing = await store.getDelivery(id, kind);
    const record = existing?.value;
    if (record?.state === 'sent' || record?.state === 'abandoned') continue;
    if (record && leaseActive(record, now)) {
      // Never overwrite a live claim: that invocation may be sending right now.
      complete = false;
      continue;
    }
    if (existing && !existing.etag) {
      // No ETag, so the record cannot be changed conditionally. An unconditional write
      // could overwrite a claim taken since the read, so the record is left as it is.
      // Retries stop anyway once the pending copy is deleted, and a new claim would
      // need an ETag. The record does not say `abandoned`, so `email.abandoned` is not
      // logged; this event reports that the email was given up on all the same.
      logger.warn('email.claim_missing_etag', { submission: id, kind });
      logger.error('email.expired_record_unchanged', {
        submission: id,
        kind,
        attempt: existing.value.attempts,
        ...(existing.value.lastError ? { code: existing.value.lastError } : {}),
      });
      continue;
    }
    const abandoned: DeliveryRecord = {
      state: 'abandoned',
      attempts: record?.attempts ?? 0,
      updatedAt: now.toISOString(),
      ...(record?.lastError ? { lastError: record.lastError } : {}),
    };
    const { modified } = existing
      ? await store.updateDelivery(id, kind, abandoned, existing.etag)
      : await store.createDelivery(id, kind, abandoned);
    if (!modified) {
      complete = false;
      continue;
    }
    logger.error('email.abandoned', { submission: id, kind, code: 'expired' });
  }
  return complete;
}

/** Parallel reads of pending submissions while loading the queue. Reads only. */
const LOAD_CONCURRENCY = 8;

interface LoadedPending {
  id: string;
  pending: PendingRecord;
  /** `receivedAt` in ms; unparsable values sort last and never expire (as before). */
  receivedMs: number;
}

/** Oldest first; the id breaks ties, so the order never depends on the store's listing. */
const byAge = (a: LoadedPending, b: LoadedPending) =>
  a.receivedMs - b.receivedMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const errorCode = (error: unknown) => (error instanceof Error ? error.name : 'unknown');

/**
 * Reads the pending submissions, a few at a time, until all are read or time runs out.
 * A read that fails is logged and left for the next run, so one unreadable record
 * cannot block the rest of the queue.
 */
async function loadPending(
  store: DeliveryStore,
  ids: string[],
  outOfTime: () => boolean,
  logger: Logger,
): Promise<{ loaded: LoadedPending[]; skipped: number }> {
  const loaded: LoadedPending[] = [];
  let next = 0;
  let failed = 0;
  const worker = async () => {
    while (next < ids.length && !outOfTime()) {
      const id = ids[next++]!;
      try {
        const pending = await store.getPending(id);
        if (!pending) continue; // Completed or expired since it was listed.
        const parsed = Date.parse(pending.receivedAt);
        loaded.push({ id, pending, receivedMs: Number.isNaN(parsed) ? Infinity : parsed });
      } catch (error) {
        failed += 1;
        logger.error('retry.processing_error', { submission: id, code: errorCode(error) });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(LOAD_CONCURRENCY, ids.length) }, worker));
  return { loaded: loaded.sort(byAge), skipped: ids.length - next + failed };
}

export interface RetryOptions {
  /** Latest time, from the start of the run, at which a new expiry or delivery may start. */
  budgetMs?: number;
  /** Wall clock in ms. Injectable for tests; independent of `deps.now`. */
  clock?: () => number;
}

/**
 * Retries emails of pending submissions (those not yet fully delivered), in two passes:
 *
 * 1. **Expiry.** Submissions older than `PENDING_MAX_AGE_MS` are given up on and their
 *    stored copy deleted, oldest first. This pass only touches Netlify Blobs: it never
 *    sends, and it runs before any email configuration is loaded, so neither slow sends
 *    nor a configuration error can keep expired personal data stored.
 * 2. **Retries.** The remaining submissions, oldest first (id as tie-breaker). The time
 *    budget is checked directly before each delivery, so no claim is taken that the run
 *    could not finish within the scheduled function's execution limit.
 *
 * Every write still goes through the same conditional claims as before: an expiry never
 * overwrites an active claim or a record changed since it was read, and a delivery only
 * sends what its own claim covers. The enquiry itself always remains in Netlify Forms.
 */
export async function retryPendingSubmissions(
  deps: DeliveryDeps,
  { budgetMs = RETRY_TIME_BUDGET_MS, clock = Date.now }: RetryOptions = {},
): Promise<RetryResult> {
  const { store, logger } = deps;
  const now = deps.now?.() ?? new Date();
  const startedAt = clock();
  const outOfTime = () => clock() - startedAt >= budgetMs;
  const result: RetryResult = { processed: 0, completed: 0, expired: 0, deferred: 0 };
  const finish = () => {
    logger.info('retry.finished', { count: result.processed });
    return result;
  };
  const exhausted = (remaining: number) => {
    result.deferred += remaining;
    logger.warn('retry.budget_exhausted', { count: result.deferred });
  };

  const ids = await store.listPendingIds();
  const { loaded, skipped } = await loadPending(store, ids, outOfTime, logger);
  result.deferred = skipped;
  const isExpired = ({ receivedMs }: LoadedPending) =>
    now.getTime() - receivedMs > PENDING_MAX_AGE_MS;
  const expired = loaded.filter(isExpired);
  const active = loaded.filter((entry) => !isExpired(entry));
  if (outOfTime() && ids.length > 0) {
    exhausted(expired.length + active.length);
    return finish();
  }

  // Pass 1: expiry. Blobs only, oldest first.
  for (const [index, { id }] of expired.entries()) {
    if (outOfTime()) {
      exhausted(expired.length - index + active.length);
      return finish();
    }
    result.processed += 1;
    try {
      if (await expireSubmission(store, id, now, logger)) {
        await store.deletePending(id);
        result.expired += 1;
      } else {
        logger.warn('retry.expiry_deferred', { submission: id });
      }
    } catch (error) {
      // The record stays pending and is looked at again in the next run.
      logger.error('retry.processing_error', { submission: id, code: errorCode(error) });
    }
  }

  // Pass 2: retries, oldest first. The budget is checked right before each delivery.
  for (const [index, { id, pending }] of active.entries()) {
    if (outOfTime()) {
      exhausted(active.length - index);
      break;
    }
    result.processed += 1;
    try {
      const outcomes = await deliverSubmission(id, pending.submission, deps);
      if (Object.values(outcomes).every((outcome) => FINAL.includes(outcome))) {
        result.completed += 1;
      }
    } catch (error) {
      if (error instanceof ConfigError) {
        // Nothing was claimed. Every other submission would fail the same way; expiry
        // has already run.
        logger.error('email.config_invalid', { variables: error.variables });
        result.deferred += active.length - index - 1;
        break;
      }
      logger.error('retry.processing_error', { submission: id, code: errorCode(error) });
    }
  }

  return finish();
}
