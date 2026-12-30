// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanupDeliveryRecords, DELIVERY_RETENTION_MS } from './cleanup';
import {
  createMemoryDeliveryStore,
  type DeliveryRecord,
  type DeliveryStore,
} from './deliveryStore';
import { EmailSendError, type EmailProvider } from './emailProvider';
import type { EmailKind } from './log';
import {
  handleSubmissionEvent,
  retryPendingSubmissions,
  type DeliveryDeps,
} from './processSubmission';
import {
  createMockProvider,
  createTestLogger,
  startLocalBlobs,
  SUBMISSION,
  TEST_CONFIG,
} from './testSupport';

const NOW = new Date('2027-03-01T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

const record = (updatedAt: string, state: DeliveryRecord['state'] = 'sent'): DeliveryRecord => ({
  state,
  attempts: 1,
  updatedAt,
  ...(state === 'sent' ? { messageId: '<m@test>' } : {}),
});

const OLD = ago(DELIVERY_RETENTION_MS + DAY_MS);
const PENDING = { receivedAt: OLD, submission: SUBMISSION };
const PERSONAL_DATA = [SUBMISSION.name, SUBMISSION.email, SUBMISSION.phone, 'Haluaisimme'];

async function seed(store: DeliveryStore, id: string, updatedAt: string, kinds?: EmailKind[]) {
  for (const kind of kinds ?? (['notification', 'confirmation'] as const)) {
    await store.putDelivery(id, kind, record(updatedAt));
  }
}

const kindsOf = async (store: DeliveryStore, id: string) =>
  (await store.listDeliveryKeys()).filter((key) => key.id === id).map((key) => key.kind);

let blobs: Awaited<ReturnType<typeof startLocalBlobs>>;
beforeAll(async () => {
  blobs = await startLocalBlobs();
});
afterAll(async () => {
  await blobs?.stop();
});

describe.each([
  ['Netlify Blobs (local server)', () => blobs.createStore()],
  ['in-memory', () => createMemoryDeliveryStore() as DeliveryStore],
])('delivery record clean-up (%s)', (_name, createStore) => {
  function setup() {
    const store = createStore();
    const logger = createTestLogger();
    const run = () => cleanupDeliveryRecords({ store, logger, now: () => NOW });
    return { store, logger, run };
  }

  it('deletes both records of a submission with no pending copy after 30 days', async () => {
    const { store, logger, run } = setup();
    await seed(store, 'old', OLD);

    expect(await run()).toEqual({ deleted: 2, deferred: 0 });
    expect(await store.listDeliveryKeys()).toEqual([]);
    expect(logger.entries.filter((e) => e.event === 'cleanup.record_deleted')).toHaveLength(2);
    expect(logger.entries.at(-1)).toMatchObject({
      event: 'cleanup.finished',
      fields: { count: 2 },
    });
  });

  it('deletes abandoned, failed and orphaned sending records alike', async () => {
    const { store, run } = setup();
    for (const state of ['abandoned', 'failed', 'sending'] as const) {
      await store.putDelivery(state, 'notification', record(OLD, state));
    }
    expect(await run()).toMatchObject({ deleted: 3 });
    expect(await store.listDeliveryKeys()).toEqual([]);
  });

  it('keeps every record while a pending copy exists, however old', async () => {
    const { store, run } = setup();
    await seed(store, 'pending', ago(365 * DAY_MS));
    await store.savePendingIfNew('pending', PENDING);

    expect(await run()).toMatchObject({ deleted: 0 });
    expect(await kindsOf(store, 'pending')).toHaveLength(2);
    expect(await store.getPending('pending')).toEqual(PENDING);
  });

  it('keeps records that are younger than or exactly 30 days old', async () => {
    const { store, run } = setup();
    await seed(store, 'young', ago(DAY_MS));
    await seed(store, 'exact', ago(DELIVERY_RETENTION_MS));
    await seed(store, 'future', new Date(NOW.getTime() + DAY_MS).toISOString());
    await seed(store, 'just-over', ago(DELIVERY_RETENTION_MS + 1));

    expect(await run()).toMatchObject({ deleted: 2 });
    expect(await kindsOf(store, 'young')).toHaveLength(2);
    expect(await kindsOf(store, 'exact')).toHaveLength(2);
    expect(await kindsOf(store, 'future')).toHaveLength(2);
    expect(await kindsOf(store, 'just-over')).toEqual([]);
  });

  it('decides per record: only the record past retention is deleted', async () => {
    const { store, run } = setup();
    await store.putDelivery('mixed', 'notification', record(OLD));
    await store.putDelivery('mixed', 'confirmation', record(ago(DAY_MS)));

    await run();
    expect(await kindsOf(store, 'mixed')).toEqual(['confirmation']);
  });

  it('never deletes pending copies', async () => {
    const { store, run } = setup();
    await store.savePendingIfNew('only-pending', PENDING);
    await seed(store, 'with-pending', OLD);
    await store.savePendingIfNew('with-pending', PENDING);

    await run();
    expect((await store.listPendingIds()).sort()).toEqual(['only-pending', 'with-pending']);
  });

  it('keeps malformed or incomplete records and logs a warning', async () => {
    const { store, logger, run } = setup();
    const malformed: Record<string, unknown> = {
      'no-updated-at': { state: 'sent', attempts: 1 },
      'bad-date': { state: 'sent', attempts: 1, updatedAt: 'not a date' },
      'not-iso': { state: 'sent', attempts: 1, updatedAt: 'Mon, 01 Jan 2024 00:00:00 GMT' },
      'impossible-date': { state: 'sent', attempts: 1, updatedAt: '2024-13-45T00:00:00.000Z' },
      'unknown-state': { state: 'done', attempts: 1, updatedAt: OLD },
      'no-attempts': { state: 'sent', updatedAt: OLD },
      'string-attempts': { state: 'sent', attempts: '1', updatedAt: OLD },
      'not-an-object': 'sent',
      null: null,
    };
    for (const [id, value] of Object.entries(malformed)) {
      await store.putDelivery(id, 'notification', value as DeliveryRecord);
    }

    expect(await run()).toMatchObject({ deleted: 0 });
    expect(await store.listDeliveryKeys()).toHaveLength(Object.keys(malformed).length);
    const warned = logger.entries.filter((e) => e.event === 'cleanup.record_malformed');
    expect(warned.map((e) => e.fields.submission).sort()).toEqual(Object.keys(malformed).sort());
  });

  it('keeps records whose updatedAt is not a real toISOString() timestamp', async () => {
    const { store, logger, run } = setup();
    const invalid: Record<string, string> = {
      // Impossible calendar dates, which Date.parse rolls over to the next month.
      'feb-30': '2024-02-30T00:00:00.000Z',
      'feb-29-no-leap-year': '2023-02-29T00:00:00.000Z',
      'apr-31': '2024-04-31T00:00:00.000Z',
      // Times outside the normal range.
      'hour-24': '2024-01-01T24:00:00.000Z',
      'leap-second': '2024-06-30T23:59:60.000Z',
      // Close to, but not exactly, the format toISOString() writes.
      'no-milliseconds': '2024-01-01T00:00:00Z',
      'offset-instead-of-z': '2024-01-01T00:00:00.000+00:00',
      'lowercase-z': '2024-01-01T00:00:00.000z',
      'surrounding-space': ' 2024-01-01T00:00:00.000Z',
    };
    for (const [id, updatedAt] of Object.entries(invalid)) {
      await store.putDelivery(id, 'notification', record(updatedAt));
    }
    // A real leap day in the same run is valid and old, so it is deleted.
    await store.putDelivery('feb-29-leap-year', 'notification', record('2024-02-29T00:00:00.000Z'));

    expect(await run()).toMatchObject({ deleted: 1 });
    expect(await kindsOf(store, 'feb-29-leap-year')).toEqual([]);
    for (const id of Object.keys(invalid)) {
      expect(await kindsOf(store, id), id).toEqual(['notification']);
    }
    const warned = logger.entries.filter((e) => e.event === 'cleanup.record_malformed');
    expect(warned.map((e) => e.fields.submission).sort()).toEqual(Object.keys(invalid).sort());
  });

  it('logs only ids, kinds and codes, never personal data', async () => {
    const { store, logger, run } = setup();
    await seed(store, 'old', OLD);
    await seed(store, 'pending', OLD);
    await store.savePendingIfNew('pending', PENDING);
    await run();
    for (const value of PERSONAL_DATA) expect(logger.serialized()).not.toContain(value);
  });
});

describe('delivery record clean-up: storage failures', () => {
  function setup(overrides: Partial<DeliveryStore> = {}) {
    const memory = createMemoryDeliveryStore();
    const store: DeliveryStore = { ...memory, ...overrides };
    const logger = createTestLogger();
    const run = () => cleanupDeliveryRecords({ store, logger, now: () => NOW });
    return { memory, store, logger, run };
  }
  const failing = () => Promise.reject(Object.assign(new Error('boom'), { name: 'BlobsError' }));

  it('keeps an unreadable record and still cleans the other submissions', async () => {
    const memory = createMemoryDeliveryStore();
    const { store, logger, run } = setup({
      ...memory,
      getDelivery: (id, kind) => (id === 'broken' ? failing() : memory.getDelivery(id, kind)),
    });
    await seed(store, 'broken', OLD);
    await seed(store, 'fine', OLD);

    expect(await run()).toMatchObject({ deleted: 2 });
    expect(await kindsOf(store, 'broken')).toHaveLength(2);
    expect(await kindsOf(store, 'fine')).toEqual([]);
    expect(logger.entries).toContainEqual({
      level: 'error',
      event: 'cleanup.processing_error',
      fields: { submission: 'broken', kind: 'notification', code: 'BlobsError' },
    });
  });

  it('deletes nothing when it cannot tell whether a pending copy exists', async () => {
    const { store, run } = setup({ getPending: failing });
    await seed(store, 'old', OLD);

    expect(await run()).toMatchObject({ deleted: 0 });
    expect(await kindsOf(store, 'old')).toHaveLength(2);
  });

  it('logs a failed delete and carries on with the next record', async () => {
    const memory = createMemoryDeliveryStore();
    const { store, logger, run } = setup({
      ...memory,
      deleteDelivery: (id, kind) =>
        kind === 'notification' ? failing() : memory.deleteDelivery(id, kind),
    });
    await seed(store, 'old', OLD);

    expect(await run()).toMatchObject({ deleted: 1 });
    expect(await kindsOf(store, 'old')).toEqual(['notification']);
    expect(logger.entries.some((e) => e.event === 'cleanup.processing_error')).toBe(true);
  });

  it('throws only if the records cannot be listed at all', async () => {
    const { run } = setup({ listDeliveryKeys: failing });
    await expect(run()).rejects.toThrow('boom');
  });

  it('stops starting submissions once the time budget is used up', async () => {
    const { store, logger } = setup();
    await seed(store, 'a', OLD);
    await seed(store, 'b', OLD);
    let time = 0;
    const result = await cleanupDeliveryRecords(
      { store, logger, now: () => NOW },
      { budgetMs: 10, clock: () => (time += 10) },
    );
    expect(result).toEqual({ deleted: 0, deferred: 2 });
    expect((await store.listDeliveryKeys()).length).toBe(4);
    expect(logger.entries).toContainEqual({
      level: 'warn',
      event: 'cleanup.budget_exhausted',
      fields: { count: 2 },
    });
  });

  /** Ten submissions, more than the four parallel workers, with both records past retention. */
  const IDS = Array.from({ length: 10 }, (_, i) => `s${i}`);

  /**
   * Wraps the in-memory store to record which submissions are read and how many are in
   * progress at once. Each submission's pending lookup takes a different number of
   * microtask turns (later ids finish first), so the workers complete out of order. No
   * timers: the interleaving is the same on every run.
   */
  function tracked(onDelete: (id: string) => void = () => {}) {
    const memory = createMemoryDeliveryStore();
    const read = new Set<string>();
    const active = new Set<string>();
    const remaining = new Map<string, number>();
    let peak = 0;
    const store: DeliveryStore = {
      ...memory,
      async getDelivery(id, kind) {
        if (!read.has(id)) {
          read.add(id);
          active.add(id);
          remaining.set(id, 2);
          peak = Math.max(peak, active.size);
        }
        return memory.getDelivery(id, kind);
      },
      async getPending(id) {
        for (let turn = 0; turn < 20 - Number(id.slice(1)); turn++) await Promise.resolve();
        return memory.getPending(id);
      },
      async deleteDelivery(id, kind) {
        await memory.deleteDelivery(id, kind);
        const left = remaining.get(id)! - 1;
        remaining.set(id, left);
        if (left === 0) active.delete(id);
        onDelete(id);
      },
    };
    return { store, read, peak: () => peak };
  }

  it('processes every submission across the parallel workers and counts each deletion', async () => {
    const { store, read, peak } = tracked();
    for (const id of IDS) await seed(store, id, OLD);
    const logger = createTestLogger();

    const result = await cleanupDeliveryRecords({ store, logger, now: () => NOW });

    expect(peak()).toBe(4); // The work really ran in parallel, four at a time.
    expect([...read].sort()).toEqual([...IDS].sort());
    expect(result).toEqual({ deleted: 20, deferred: 0 });
    expect(await store.listDeliveryKeys()).toEqual([]);
    expect(logger.entries.filter((e) => e.event === 'cleanup.record_deleted')).toHaveLength(20);
    expect(logger.entries.at(-1)).toMatchObject({
      event: 'cleanup.finished',
      fields: { count: 20 },
    });
  });

  it('starts no new submission once the budget runs out mid-run; the rest wait', async () => {
    let time = 0;
    // The budget runs out as soon as the first submission's first record is deleted.
    const { store, read } = tracked(() => (time = 1000));
    for (const id of IDS) await seed(store, id, OLD);
    const logger = createTestLogger();

    const result = await cleanupDeliveryRecords(
      { store, logger, now: () => NOW },
      { budgetMs: 1000, clock: () => time },
    );

    // The four submissions already started finish (both records each); none start after.
    const started = IDS.slice(0, 4);
    const untouched = IDS.slice(4);
    expect([...read].sort()).toEqual(started);
    expect(result).toEqual({ deleted: 8, deferred: 6 });
    for (const id of started) expect(await kindsOf(store, id)).toEqual([]);
    for (const id of untouched) expect(await kindsOf(store, id)).toHaveLength(2);
    expect(logger.entries).toContainEqual({
      level: 'warn',
      event: 'cleanup.budget_exhausted',
      fields: { count: 6 },
    });

    // The next run, with a fresh budget, picks up the rest.
    expect(await cleanupDeliveryRecords({ store, logger, now: () => NOW })).toEqual({
      deleted: 12,
      deferred: 0,
    });
    expect(await store.listDeliveryKeys()).toEqual([]);
  });
});

describe('delivery record clean-up alongside contact processing', () => {
  // Delivery results are timestamped with the wall clock and claims with `deps.now`, so
  // Date is faked here to keep both, and the clean-up's own `now`, on one timeline.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-10T10:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(store: DeliveryStore = createMemoryDeliveryStore()) {
    const provider = createMockProvider();
    const deps: DeliveryDeps = {
      store,
      logger: createTestLogger(),
      email: () => ({ config: TEST_CONFIG, provider: provider as EmailProvider }),
    };
    return {
      store,
      provider,
      deps,
      advance: (ms: number) => vi.setSystemTime(Date.now() + ms),
      /** One clean-up run, `days` from now. */
      cleanup: (days: number) =>
        cleanupDeliveryRecords({
          store,
          logger: createTestLogger(),
          now: () => new Date(Date.now() + days * DAY_MS),
        }),
    };
  }

  const event = { payload: { id: 'sub-1', form_name: 'contact', data: SUBMISSION } };

  it('keeps a failed submission retryable: records stay while it is pending', async () => {
    const { store, provider, deps, advance, cleanup } = setup();
    provider.set('confirmation', new EmailSendError('server_error', { status: 503 }));
    expect(await handleSubmissionEvent(event, deps)).toEqual({ status: 500 });

    // The retry function has not run for weeks; the copy is still pending.
    expect(await cleanup(31)).toMatchObject({ deleted: 0 });
    expect(await kindsOf(store, 'sub-1')).toHaveLength(2);

    provider.set('confirmation', 'accept');
    advance(60 * 60 * 1000);
    await retryPendingSubmissions(deps);
    // Only the confirmation is resent; the notification record survived clean-up.
    expect(provider.calls).toEqual(['notification', 'confirmation', 'confirmation']);
    expect(await store.getPending('sub-1')).toBeNull();

    // Once nothing is pending, the records go after 30 days, and only then.
    expect(await cleanup(29)).toMatchObject({ deleted: 0 });
    expect(await cleanup(31)).toMatchObject({ deleted: 2 });
  });

  it('keeps duplicate protection within the retention period', async () => {
    const { provider, deps, cleanup } = setup();
    await handleSubmissionEvent(event, deps);
    await cleanup(29);

    expect(await handleSubmissionEvent(event, deps)).toEqual({ status: 200 });
    expect(provider.calls).toEqual(['notification', 'confirmation']);
  });

  it('never needs the clean-up operations to process a submission', async () => {
    // Submission and retry processing must not depend on the clean-up: with its store
    // operations broken, both work exactly as before.
    const memory = createMemoryDeliveryStore();
    const broken = () => Promise.reject(new Error('clean-up operation used'));
    const { provider, deps } = setup({
      ...memory,
      listDeliveryKeys: broken,
      deleteDelivery: broken,
    });
    provider.set('confirmation', new EmailSendError('timeout'));
    expect(await handleSubmissionEvent(event, deps)).toEqual({ status: 500 });

    provider.set('confirmation', 'accept');
    await retryPendingSubmissions(deps);
    expect(provider.calls).toEqual(['notification', 'confirmation', 'confirmation']);
    expect(memory.pending.size).toBe(0);
  });
});
