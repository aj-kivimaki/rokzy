// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMemoryDeliveryStore, type DeliveryStore } from './deliveryStore';
import { EmailSendError, type EmailProvider, type SendResult } from './emailProvider';
import type { EmailKind } from './log';
import {
  handleSubmissionEvent,
  LEASE_MS,
  MAX_ATTEMPTS,
  PENDING_MAX_AGE_MS,
  retryPendingSubmissions,
  type DeliveryDeps,
} from './processSubmission';
import { createTestLogger, startLocalBlobs, SUBMISSION, TEST_CONFIG } from './testSupport';

/**
 * Concurrency and storage-failure scenarios for the delivery records. Each one runs
 * against the production Netlify Blobs adapter (local BlobsServer) and the in-memory
 * twin. Overlapping invocations are interleaved step by step with gated sends, because
 * the local server does not make parallel conditional writes atomic.
 */

const START = new Date('2027-01-10T10:00:00Z');
const PERSONAL_DATA = [SUBMISSION.name, SUBMISSION.email, SUBMISSION.phone, 'Haluaisimme'];

const event = () => ({
  payload: { id: 'sub-1', form_name: 'contact', data: { ...SUBMISSION, 'bot-field': '' } },
});

/** A send that resolves or rejects only when the test says so. */
function gate() {
  let release!: (result: SendResult) => void;
  let fail!: (error: Error) => void;
  const promise = new Promise<SendResult>((resolve, reject) => {
    release = resolve;
    fail = reject;
  });
  return { promise, release: () => release({ messageId: '<gated@test>' }), fail };
}

/** Provider that accepts by default; queued handlers take over individual sends. */
function scriptedProvider() {
  const calls: EmailKind[] = [];
  /** Submission ids in the order their notifications reached the provider. */
  const notified: string[] = [];
  const next: Record<EmailKind, Array<() => Promise<SendResult>>> = {
    notification: [],
    confirmation: [],
  };
  const provider: EmailProvider = {
    async send(message) {
      const kind: EmailKind = message.tags.includes('contact-notification')
        ? 'notification'
        : 'confirmation';
      calls.push(kind);
      if (kind === 'notification') {
        notified.push(/Viite \(Netlify Forms\): (\S+)/.exec(message.text)![1]!);
      }
      const handler = next[kind].shift();
      return handler ? handler() : { messageId: `<${kind}-${calls.length}@test>` };
    },
  };
  return { provider, calls, notified, next };
}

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
])('%s', (_name, createStore) => {
  function setup(wrap: (store: DeliveryStore) => DeliveryStore = (store) => store) {
    const store = wrap(createStore());
    const logger = createTestLogger();
    const { provider, calls, notified, next } = scriptedProvider();
    let now = START;
    const deps: DeliveryDeps = {
      store,
      logger,
      now: () => now,
      email: () => ({ config: TEST_CONFIG, provider }),
    };
    return {
      store,
      logger,
      calls,
      notified,
      next,
      deps,
      advance: (ms: number) => (now = new Date(now.getTime() + ms)),
      record: async (kind: EmailKind) => (await store.getDelivery('sub-1', kind))?.value,
      events: (name: string) => logger.entries.filter((e) => e.event === name),
      /** Sends per email kind (parallel sends may reach the provider in either order). */
      count: () => ({
        notification: calls.filter((kind) => kind === 'notification').length,
        confirmation: calls.filter((kind) => kind === 'confirmation').length,
      }),
    };
  }

  describe('an invocation that outlived its claim', () => {
    async function overtaken(finishStale: (send: ReturnType<typeof gate>) => void) {
      const t = setup();
      const stale = gate();
      t.next.notification.push(() => stale.promise);

      // A: sends both; its notification send hangs past the lease.
      const a = handleSubmissionEvent(event(), t.deps);
      await vi.waitFor(async () => expect((await t.record('confirmation'))?.state).toBe('sent'));
      expect(t.count()).toEqual({ notification: 1, confirmation: 1 });

      // B: a duplicate event after the lease expired takes over and sends.
      t.advance(LEASE_MS + 1);
      expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(200);
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });

      // A finally finishes.
      finishStale(stale);
      expect((await a).status).toBe(200);
      return t;
    }

    it('does not overwrite the newer claim after its own send is accepted', async () => {
      const t = await overtaken((send) => send.release());
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
      expect(t.events('email.claim_lost')).toEqual([
        expect.objectContaining({
          fields: { submission: 'sub-1', kind: 'notification', attempt: 1 },
        }),
      ]);
    });

    it('does not turn a newer "sent" into "failed", which would cause a resend', async () => {
      const t = await overtaken((send) => send.fail(new EmailSendError('timeout')));
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
      expect(t.events('email.claim_lost')).toHaveLength(1);

      t.advance(60 * 60 * 1000);
      await retryPendingSubmissions(t.deps);
      expect(t.count()).toEqual({ notification: 2, confirmation: 1 });
      expect(await t.store.listPendingIds()).toEqual([]);
    });
  });

  describe('expiry in the scheduled retry', () => {
    it('never abandons an email whose claim is still active', async () => {
      const t = setup();
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));
      await handleSubmissionEvent(event(), t.deps);
      expect(await t.record('notification')).toMatchObject({ state: 'failed' });

      // 72 h later a duplicate event claims the notification while the retry runs.
      t.advance(PENDING_MAX_AGE_MS + 1);
      const sending = gate();
      t.next.notification.push(() => sending.promise);
      const live = handleSubmissionEvent(event(), t.deps);
      await vi.waitFor(() => expect(t.calls).toHaveLength(3));

      const first = await retryPendingSubmissions(t.deps);
      expect(first.expired).toBe(0);
      expect(await t.record('notification')).toMatchObject({ state: 'sending' });
      expect(await t.store.listPendingIds()).toEqual(['sub-1']);
      expect(t.events('retry.expiry_deferred')).toHaveLength(1);

      sending.release();
      expect((await live).status).toBe(200);
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
      expect(t.events('email.abandoned')).toHaveLength(0);
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    it('abandons a claim whose lease has expired', async () => {
      const t = setup();
      await t.store.savePendingIfNew('sub-1', {
        receivedAt: START.toISOString(),
        submission: SUBMISSION,
      });
      await t.store.createDelivery('sub-1', 'notification', {
        state: 'sending',
        attempts: 1,
        updatedAt: START.toISOString(),
        leaseUntil: new Date(START.getTime() + LEASE_MS).toISOString(),
        claimId: 'crashed',
      });
      t.advance(PENDING_MAX_AGE_MS + 1);

      const result = await retryPendingSubmissions(t.deps);
      expect(result.expired).toBe(1);
      expect(await t.record('notification')).toMatchObject({ state: 'abandoned', attempts: 1 });
      expect(await t.record('confirmation')).toMatchObject({ state: 'abandoned', attempts: 0 });
      expect(t.calls).toEqual([]);
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    it('does not overwrite a record another invocation changed in the meantime', async () => {
      let interfere = false;
      const t = setup((store) => ({
        ...store,
        async updateDelivery(id, kind, record, etag) {
          if (interfere && record.state === 'abandoned') {
            interfere = false;
            // Another invocation records an accepted send between read and write.
            await store.putDelivery(id, kind, { state: 'sent', attempts: 2, updatedAt: 'x' });
          }
          return store.updateDelivery(id, kind, record, etag);
        },
      }));
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));
      await handleSubmissionEvent(event(), t.deps);
      t.advance(PENDING_MAX_AGE_MS + 1);

      interfere = true;
      expect((await retryPendingSubmissions(t.deps)).expired).toBe(0);
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
      expect(await t.store.listPendingIds()).toEqual(['sub-1']);

      expect((await retryPendingSubmissions(t.deps)).expired).toBe(1);
      expect(await t.store.listPendingIds()).toEqual([]);
      expect(t.events('email.abandoned')).toHaveLength(0);
    });
  });

  describe('retry order and overlapping retry runs', () => {
    const pend = (t: ReturnType<typeof setup>, id: string, receivedAt: Date) =>
      t.store.savePendingIfNew(id, {
        receivedAt: receivedAt.toISOString(),
        submission: SUBMISSION,
      });
    const at = (hoursBefore: number) => new Date(START.getTime() - hoursBefore * 60 * 60 * 1000);

    it('retries oldest first with the id as tie-breaker, whatever order the store lists', async () => {
      const t = setup();
      // Neither insertion order nor key order matches age.
      await pend(t, 'a-new', at(0));
      await pend(t, 'c-tie', at(3));
      await pend(t, 'z-old', at(2));
      await pend(t, 'b-tie', at(3));
      await pend(t, 'm-mid', at(1));

      const result = await retryPendingSubmissions(t.deps);

      expect(result).toEqual({ processed: 5, completed: 5, expired: 0, deferred: 0 });
      expect(t.notified).toEqual(['b-tie', 'c-tie', 'z-old', 'm-mid', 'a-new']);
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    it('expires oldest first, before any retry is sent', async () => {
      const t = setup();
      await pend(t, 'a-live', at(1));
      await pend(t, 'b-expired', at(80));
      await pend(t, 'c-expired', at(90));
      t.next.notification.push(async () => {
        // By the first send, both expired copies are already gone.
        expect((await t.store.listPendingIds()).sort()).toEqual(['a-live']);
        return { messageId: '<live@test>' };
      });

      const result = await retryPendingSubmissions(t.deps);

      expect(result).toEqual({ processed: 3, completed: 1, expired: 2, deferred: 0 });
      expect(t.notified).toEqual(['a-live']);
      expect(t.events('email.abandoned').filter((e) => e.fields.kind === 'notification')).toEqual([
        expect.objectContaining({ fields: expect.objectContaining({ submission: 'c-expired' }) }),
        expect.objectContaining({ fields: expect.objectContaining({ submission: 'b-expired' }) }),
      ]);
    });

    it('two overlapping retry runs send each email exactly once', async () => {
      const t = setup();
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));
      await handleSubmissionEvent(event(), t.deps);
      expect(t.count()).toEqual({ notification: 1, confirmation: 1 });

      // Run A's notification send hangs; run B (e.g. "Run now") starts meanwhile.
      const slow = gate();
      t.next.notification.push(() => slow.promise);
      const a = retryPendingSubmissions(t.deps);
      await vi.waitFor(() => expect(t.calls).toHaveLength(3));
      const b = await retryPendingSubmissions(t.deps);
      expect(b.completed).toBe(0);
      expect(t.count()).toEqual({ notification: 2, confirmation: 1 });

      slow.release();
      expect((await a).completed).toBe(1);
      expect(t.count()).toEqual({ notification: 2, confirmation: 1 });
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    /**
     * Run B reads the pending copy, then pauses; `meanwhile` changes the records; B then
     * delivers from its old copy.
     */
    async function staleCopy(
      t: ReturnType<typeof setup>,
      depsB: DeliveryDeps,
      meanwhile: () => Promise<unknown>,
    ) {
      const paused = gate();
      let holding = true;
      let waiting = false;
      const getPending = t.store.getPending.bind(t.store);
      t.store.getPending = async (id) => {
        const pending = await getPending(id);
        if (holding) {
          holding = false;
          waiting = true;
          await paused.promise;
        }
        return pending;
      };
      const b = retryPendingSubmissions(depsB);
      await vi.waitFor(() => expect(waiting).toBe(true));
      await meanwhile();
      paused.release();
      return b;
    }

    it('a run holding an old copy sends nothing for a submission another run expired', async () => {
      const t = setup();
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));
      await handleSubmissionEvent(event(), t.deps);
      // B still sees the submission as active; A, an hour later, sees it as expired.
      t.advance(PENDING_MAX_AGE_MS - 60 * 1000);
      const depsB = { ...t.deps, now: () => new Date(START.getTime() + PENDING_MAX_AGE_MS - 1) };
      t.advance(2 * 60 * 1000);

      const b = await staleCopy(t, depsB, async () => {
        expect((await retryPendingSubmissions(t.deps)).expired).toBe(1);
      });

      expect(b).toMatchObject({ completed: 1, expired: 0 });
      expect(t.count()).toEqual({ notification: 1, confirmation: 1 });
      expect(await t.record('notification')).toMatchObject({ state: 'abandoned', attempts: 1 });
      expect(await t.record('confirmation')).toMatchObject({ state: 'sent' });
      expect(await t.store.listPendingIds()).toEqual([]);
      expect(t.events('email.sent')).toHaveLength(1); // the original confirmation only
    });

    it('a run holding an old copy does not resend a submission completed meanwhile', async () => {
      const t = setup();
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));
      await handleSubmissionEvent(event(), t.deps);

      const b = await staleCopy(t, t.deps, async () => {
        // A duplicate event completes the notification and deletes the stored copy.
        expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(200);
        expect(await t.store.listPendingIds()).toEqual([]);
      });

      expect(b.completed).toBe(1);
      expect(t.count()).toEqual({ notification: 2, confirmation: 1 });
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
    });
  });

  describe('storage failure after the send', () => {
    /** Store whose write of `state` for `kind` throws once. */
    const failingWrite =
      (kind: EmailKind, state: 'sent' | 'failed') =>
      (store: DeliveryStore): DeliveryStore => {
        let armed = true;
        return {
          ...store,
          async updateDelivery(id, k, record, etag) {
            if (armed && k === kind && record.state === state) {
              armed = false;
              throw new Error(`blobs unavailable for ${SUBMISSION.email}`);
            }
            return store.updateDelivery(id, k, record, etag);
          },
        };
      };

    it('Brevo accepted but "sent" was not recorded: resent only after the lease (at-least-once)', async () => {
      const t = setup(failingWrite('confirmation', 'sent'));
      const result = await handleSubmissionEvent(event(), t.deps);

      expect(result.status).toBe(500);
      expect(await t.record('notification')).toMatchObject({ state: 'sent' });
      expect(await t.record('confirmation')).toMatchObject({ state: 'sending', attempts: 1 });
      expect(t.events('email.record_failed')).toEqual([
        expect.objectContaining({
          level: 'error',
          fields: {
            submission: 'sub-1',
            kind: 'confirmation',
            attempt: 1,
            code: 'Error',
            messageId: expect.stringContaining('confirmation'),
          },
        }),
      ]);
      expect(await t.store.listPendingIds()).toEqual(['sub-1']);
      const logs = t.logger.serialized();
      for (const value of PERSONAL_DATA) expect(logs).not.toContain(value);

      // Within the lease nothing is resent.
      await retryPendingSubmissions(t.deps);
      expect(t.count()).toEqual({ notification: 1, confirmation: 1 });

      // After it, the confirmation (only) is sent again and recorded.
      t.advance(LEASE_MS + 1);
      await retryPendingSubmissions(t.deps);
      expect(t.count()).toEqual({ notification: 1, confirmation: 2 });
      expect(await t.record('confirmation')).toMatchObject({ state: 'sent', attempts: 2 });
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    it('a failed send that could not be recorded is retried after the lease', async () => {
      const t = setup(failingWrite('notification', 'failed'));
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));
      expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(500);
      // The result was not recorded, so only `email.record_failed` is logged.
      expect(t.events('email.failed')).toHaveLength(0);
      expect(t.events('email.record_failed')).toHaveLength(1);
      expect(await t.record('notification')).toMatchObject({ state: 'sending' });

      t.advance(LEASE_MS + 1);
      await retryPendingSubmissions(t.deps);
      expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    it('a storage error on one email does not cut the other off mid-send', async () => {
      const t = setup((store) => ({
        ...store,
        async getDelivery(id, kind) {
          if (kind === 'confirmation') throw new Error('blobs unavailable');
          return store.getDelivery(id, kind);
        },
      }));
      t.next.notification.push(
        () => new Promise((resolve) => setTimeout(() => resolve({ messageId: '<n@test>' }), 30)),
      );

      const result = await handleSubmissionEvent(event(), t.deps);
      expect(result.status).toBe(500);
      // The notification finished and was recorded before the invocation returned.
      expect(await t.record('notification')).toMatchObject({ state: 'sent' });
    });
  });

  it('falls back to an unconditional write when a claim returns no ETag', async () => {
    const t = setup((store) => ({
      ...store,
      async createDelivery(id, kind, record) {
        const result = await store.createDelivery(id, kind, record);
        return result.modified ? { modified: true, etag: '' } : result;
      },
    }));
    expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(200);
    expect(await t.record('notification')).toMatchObject({ state: 'sent' });
    expect(await t.record('confirmation')).toMatchObject({ state: 'sent' });
    expect(t.events('email.claim_missing_etag')).toHaveLength(2);
    expect(await t.store.listPendingIds()).toEqual([]);
  });

  it('gives every claim a unique id, so a claim ETag is never reused', async () => {
    const t = setup();
    const stuck = gate();
    t.next.notification.push(() => stuck.promise);
    const a = handleSubmissionEvent(event(), t.deps);
    await vi.waitFor(() => expect(t.calls).toContain('notification'));
    const first = await t.store.getDelivery('sub-1', 'notification');

    t.advance(LEASE_MS + 1);
    const second = gate();
    t.next.notification.push(() => second.promise);
    const b = handleSubmissionEvent(event(), t.deps);
    await vi.waitFor(async () => expect((await t.record('notification'))?.attempts).toBe(2));
    const next = await t.store.getDelivery('sub-1', 'notification');

    expect(first?.value.claimId).toMatch(/^[0-9a-f-]{36}$/);
    expect(next?.value.claimId).toMatch(/^[0-9a-f-]{36}$/);
    expect(next?.value.claimId).not.toBe(first?.value.claimId);
    expect(next?.etag).not.toBe(first?.etag);
    stuck.release();
    second.release();
    await Promise.all([a, b]);
  });

  describe('the last attempt', () => {
    /** Notification failed `MAX_ATTEMPTS - 1` times; confirmation already sent. */
    async function atLastAttempt(wrap?: (store: DeliveryStore) => DeliveryStore) {
      const t = setup(wrap);
      await t.store.savePendingIfNew('sub-1', {
        receivedAt: START.toISOString(),
        submission: SUBMISSION,
      });
      await t.store.createDelivery('sub-1', 'notification', {
        state: 'failed',
        attempts: MAX_ATTEMPTS - 1,
        updatedAt: START.toISOString(),
        lastError: 'server_error',
      });
      await t.store.createDelivery('sub-1', 'confirmation', {
        state: 'sent',
        attempts: 1,
        updatedAt: START.toISOString(),
      });
      return t;
    }

    /** Store whose next notification write of `state` is intercepted once. */
    const interceptOnce =
      (state: 'sent' | 'abandoned', intercept: (store: DeliveryStore) => Promise<void>) =>
      (store: DeliveryStore): DeliveryStore => {
        let armed = true;
        return {
          ...store,
          async updateDelivery(id, kind, record, etag) {
            if (armed && kind === 'notification' && record.state === state) {
              armed = false;
              await intercept(store);
            }
            return store.updateDelivery(id, kind, record, etag);
          },
        };
      };

    it('logs no email.abandoned when the claim was lost', async () => {
      const t = await atLastAttempt(
        // Another invocation takes over and records an accepted send first.
        interceptOnce('abandoned', (store) =>
          store.putDelivery('sub-1', 'notification', {
            state: 'sent',
            attempts: MAX_ATTEMPTS,
            updatedAt: START.toISOString(),
          }),
        ),
      );
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));

      expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(200);
      expect(t.events('email.claim_lost')).toHaveLength(1);
      expect(t.events('email.abandoned')).toHaveLength(0);
      expect(t.events('email.failed')).toHaveLength(0);
      expect(await t.record('notification')).toMatchObject({ state: 'sent' });

      t.advance(60 * 60 * 1000);
      await retryPendingSubmissions(t.deps);
      expect(t.count()).toEqual({ notification: 1, confirmation: 0 });
      expect(t.events('email.abandoned')).toHaveLength(0);
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    it('logs no email.abandoned when the result write fails; abandons once later', async () => {
      const t = await atLastAttempt(
        interceptOnce('abandoned', async () => {
          throw new Error('blobs unavailable');
        }),
      );
      t.next.notification.push(() => Promise.reject(new EmailSendError('server_error')));

      expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(500);
      expect(t.events('email.record_failed')).toHaveLength(1);
      expect(t.events('email.abandoned')).toHaveLength(0);
      expect(await t.record('notification')).toMatchObject({
        state: 'sending',
        attempts: MAX_ATTEMPTS,
      });

      // After the lease the record really is abandoned, logged exactly once, no resend.
      t.advance(LEASE_MS + 1);
      await retryPendingSubmissions(t.deps);
      expect(await t.record('notification')).toMatchObject({ state: 'abandoned' });
      expect(t.events('email.abandoned')).toHaveLength(1);
      expect(t.count()).toEqual({ notification: 1, confirmation: 0 });
      expect(await t.store.listPendingIds()).toEqual([]);
    });

    it('an unrecorded send on the last attempt is abandoned without another send', async () => {
      const t = await atLastAttempt(
        interceptOnce('sent', async () => {
          throw new Error('blobs unavailable');
        }),
      );

      expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(500);
      expect(t.events('email.record_failed')).toEqual([
        expect.objectContaining({
          fields: expect.objectContaining({ kind: 'notification', attempt: MAX_ATTEMPTS }),
        }),
      ]);
      expect(await t.record('notification')).toMatchObject({ state: 'sending' });

      t.advance(LEASE_MS + 1);
      await retryPendingSubmissions(t.deps);
      expect(await t.record('notification')).toMatchObject({
        state: 'abandoned',
        attempts: MAX_ATTEMPTS,
      });
      expect(t.count()).toEqual({ notification: 1, confirmation: 0 });
      expect(t.events('email.abandoned')).toHaveLength(1);
      expect(await t.store.listPendingIds()).toEqual([]);
    });
  });

  describe('expiry when a read returns no ETag', () => {
    /** Store that reports no ETag for the notification record. */
    const withoutETag = (store: DeliveryStore): DeliveryStore => ({
      ...store,
      async getDelivery(id, kind) {
        const entry = await store.getDelivery(id, kind);
        return entry && kind === 'notification' ? { ...entry, etag: '' } : entry;
      },
    });

    async function expired(notification: Parameters<DeliveryStore['createDelivery']>[2]) {
      const t = setup(withoutETag);
      await t.store.savePendingIfNew('sub-1', {
        receivedAt: START.toISOString(),
        submission: SUBMISSION,
      });
      await t.store.createDelivery('sub-1', 'notification', notification);
      await t.store.createDelivery('sub-1', 'confirmation', {
        state: 'sent',
        attempts: 1,
        updatedAt: START.toISOString(),
      });
      t.advance(PENDING_MAX_AGE_MS + 1);
      return t;
    }

    it('completes and deletes the stored submission without overwriting the record', async () => {
      const failed = {
        state: 'failed',
        attempts: 2,
        updatedAt: START.toISOString(),
        lastError: 'server_error',
      } as const;
      const t = await expired(failed);

      const result = await retryPendingSubmissions(t.deps);
      expect(result.expired).toBe(1);
      expect(await t.store.listPendingIds()).toEqual([]);
      expect(await t.store.getPending('sub-1')).toBeNull();
      // Left as it was: an unconditional write could overwrite a newer claim.
      expect(await t.record('notification')).toEqual(failed);
      expect(t.events('email.claim_missing_etag')).toEqual([
        expect.objectContaining({
          level: 'warn',
          fields: { submission: 'sub-1', kind: 'notification' },
        }),
      ]);
      // The record still says `failed`, so `email.abandoned` would be false.
      expect(t.events('email.abandoned')).toHaveLength(0);
      expect(t.events('email.expired_record_unchanged')).toEqual([
        expect.objectContaining({
          level: 'error',
          fields: {
            submission: 'sub-1',
            kind: 'notification',
            attempt: 2,
            code: 'server_error',
          },
        }),
      ]);
      expect(t.calls).toEqual([]);
    });

    it('still defers an email whose claim is active', async () => {
      const live = {
        state: 'sending',
        attempts: 2,
        updatedAt: START.toISOString(),
        leaseUntil: new Date(START.getTime() + PENDING_MAX_AGE_MS + LEASE_MS).toISOString(),
        claimId: 'live',
      } as const;
      const t = await expired(live);

      expect((await retryPendingSubmissions(t.deps)).expired).toBe(0);
      expect(await t.store.listPendingIds()).toEqual(['sub-1']);
      expect(await t.record('notification')).toEqual(live);
      expect(t.events('retry.expiry_deferred')).toHaveLength(1);
      expect(t.events('email.abandoned')).toHaveLength(0);
      expect(t.events('email.expired_record_unchanged')).toHaveLength(0);
    });
  });

  it('an ambiguous claim write delays the email until after the lease, then sends it once', async () => {
    let armed = true;
    const t = setup((store) => ({
      ...store,
      async createDelivery(id, kind, record) {
        const result = await store.createDelivery(id, kind, record);
        if (armed && kind === 'notification' && result.modified) {
          // The write succeeded, but its response was lost and the retry was rejected.
          armed = false;
          return { modified: false };
        }
        return result;
      },
    }));

    expect((await handleSubmissionEvent(event(), t.deps)).status).toBe(200);
    expect(t.count()).toEqual({ notification: 0, confirmation: 1 });
    expect(await t.record('notification')).toMatchObject({ state: 'sending', attempts: 1 });

    // Within the lease nobody sends it.
    await retryPendingSubmissions(t.deps);
    expect(t.count()).toEqual({ notification: 0, confirmation: 1 });

    t.advance(LEASE_MS + 1);
    await retryPendingSubmissions(t.deps);
    expect(t.count()).toEqual({ notification: 1, confirmation: 1 });
    expect(await t.record('notification')).toMatchObject({ state: 'sent', attempts: 2 });
    expect(await t.store.listPendingIds()).toEqual([]);
  });

  it('two concurrent fresh claims (read, read, create, create): exactly one wins', async () => {
    // Both invocations read "no record" before either creates one. The creates are then
    // issued one after the other, because the local server is not atomic under truly
    // parallel conditional writes (see testSupport.ts).
    const reads = new Map<EmailKind, Array<() => void>>();
    let creates: Promise<unknown> = Promise.resolve();
    const t = setup((store) => ({
      ...store,
      async getDelivery(id, kind) {
        const entry = await store.getDelivery(id, kind);
        const waiting = reads.get(kind) ?? [];
        reads.set(kind, waiting);
        if (waiting.length < 2) {
          await new Promise<void>((resolve) => {
            waiting.push(resolve);
            if (waiting.length === 2) waiting.forEach((release) => release());
          });
        }
        return entry;
      },
      createDelivery(id, kind, record) {
        const result = creates.then(() => store.createDelivery(id, kind, record));
        creates = result.catch(() => undefined);
        return result;
      },
    }));

    const results = await Promise.all([
      handleSubmissionEvent(event(), t.deps),
      handleSubmissionEvent(event(), t.deps),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(t.count()).toEqual({ notification: 1, confirmation: 1 });
    for (const kind of ['notification', 'confirmation'] as const) {
      expect(
        t
          .events('email.skipped')
          .filter((e) => e.fields?.kind === kind && e.fields.code === 'in-progress'),
      ).toHaveLength(1);
      expect(await t.record(kind)).toMatchObject({ state: 'sent', attempts: 1 });
    }
    expect(await t.store.listPendingIds()).toEqual([]);
  });
});
