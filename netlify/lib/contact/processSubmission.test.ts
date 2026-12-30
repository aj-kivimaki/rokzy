// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ConfigError, type EmailConfig } from './config';
import { createMemoryDeliveryStore } from './deliveryStore';
import { EmailSendError, type EmailProvider } from './emailProvider';
import {
  handleSubmissionEvent,
  LEASE_MS,
  MAX_ATTEMPTS,
  PENDING_MAX_AGE_MS,
  retryPendingSubmissions,
  type DeliveryDeps,
} from './processSubmission';
import { createMockProvider, createTestLogger, SUBMISSION, TEST_CONFIG } from './testSupport';

const START = new Date('2027-01-10T10:00:00Z');

function setup(provider = createMockProvider(), config: EmailConfig | Error = TEST_CONFIG) {
  const store = createMemoryDeliveryStore();
  const logger = createTestLogger();
  let now = START;
  const deps: DeliveryDeps = {
    store,
    logger,
    now: () => now,
    email: () => {
      if (config instanceof Error) throw config;
      return { config, provider: provider as EmailProvider };
    },
  };
  return {
    store,
    logger,
    provider,
    deps,
    advance: (ms: number) => (now = new Date(now.getTime() + ms)),
    state: (id: string, kind: string) => store.deliveries.get(`delivery/${id}/${kind}`)?.value,
  };
}

function event(data: Record<string, unknown> = {}, payload: Record<string, unknown> = {}) {
  return {
    payload: {
      id: 'sub-1',
      form_name: 'contact',
      created_at: '2027-01-10T10:00:00Z',
      human_fields: {},
      data: { ...SUBMISSION, 'bot-field': '', ip: '192.0.2.1', ...data },
      ...payload,
    },
  };
}

const PERSONAL_DATA = [SUBMISSION.name, SUBMISSION.email, SUBMISSION.phone, 'Haluaisimme'];

function expectNoPersonalData(serialized: string) {
  for (const value of PERSONAL_DATA) expect(serialized).not.toContain(value);
}

describe('valid submission', () => {
  it('sends the notification and the confirmation once each', async () => {
    const t = setup();
    const result = await handleSubmissionEvent(event(), t.deps);

    expect(result.status).toBe(200);
    expect(t.provider.sent).toHaveLength(2);
    const [notification, confirmation] = ['notification', 'confirmation'].map((kind) =>
      t.provider.sent.find((m) => m.tags.includes(`contact-${kind}`))!,
    );

    expect(notification!.to).toEqual({ email: 'company@example.test' });
    expect(notification!.from).toEqual(TEST_CONFIG.from);
    expect(notification!.replyTo).toEqual({ email: SUBMISSION.email, name: SUBMISSION.name });
    expect(notification!.text).toContain('sub-1');

    expect(confirmation!.to).toEqual({ email: SUBMISSION.email, name: SUBMISSION.name });
    expect(confirmation!.from).toEqual(TEST_CONFIG.from);
    expect(confirmation!.replyTo.email).toBe('contact@example.test');
    expect(confirmation!.subject).toBe('Kiitos yhteydenotostasi – ROKZY EVENTS');

    expect(t.state('sub-1', 'notification')).toMatchObject({ state: 'sent', attempts: 1 });
    expect(t.state('sub-1', 'confirmation')).toMatchObject({
      state: 'sent',
      messageId: expect.any(String),
    });
    // The stored copy of the submission is removed once both emails are accepted.
    expect(t.store.pending.size).toBe(0);
  });

  it('logs no personal data', async () => {
    const t = setup();
    await handleSubmissionEvent(event(), t.deps);
    expectNoPersonalData(t.logger.serialized());
    expect(t.logger.entries.map((e) => e.event)).toEqual(['email.sent', 'email.sent']);
  });
});

describe('invalid submissions', () => {
  it('ignores malformed events', async () => {
    const t = setup();
    expect((await handleSubmissionEvent({ nope: true }, t.deps)).status).toBe(200);
    expect(t.provider.sent).toHaveLength(0);
    expect(t.logger.entries[0]).toMatchObject({
      level: 'error',
      event: 'submission.malformed_event',
    });
  });

  it('ignores other forms', async () => {
    const t = setup();
    await handleSubmissionEvent(event({}, { form_name: 'newsletter' }), t.deps);
    expect(t.provider.sent).toHaveLength(0);
  });

  it('does not send for a filled honeypot', async () => {
    const t = setup();
    await handleSubmissionEvent(event({ 'bot-field': 'http://spam.test' }), t.deps);
    expect(t.provider.sent).toHaveLength(0);
    expect(t.store.pending.size).toBe(0);
  });

  it('does not send for data failing server-side validation, and logs field names only', async () => {
    const t = setup();
    const result = await handleSubmissionEvent(
      event({ email: 'maija-at-example', subject: 'not-a-subject', language: undefined }),
      t.deps,
    );
    expect(result.status).toBe(200);
    expect(t.provider.sent).toHaveLength(0);
    expect(t.logger.entries[0]).toMatchObject({
      event: 'submission.invalid',
      fields: { submission: 'sub-1', fields: ['email', 'subject', 'language'] },
    });
    expect(t.logger.serialized()).not.toContain('maija-at-example');
  });

  it.each([
    ['a right-to-left override', 'Maija\u202eMeikäläinen'],
    ['a zero-width space', 'Maija\u200bMeikäläinen'],
    ['a line separator', 'Maija\u2028Meikäläinen'],
    ['an address-like display name', 'CEO <ceo@example.fi>'],
  ])(
    'rejects a name containing %s before any storage or email, logging the field name only',
    async (_label, name) => {
      const t = setup();
      const result = await handleSubmissionEvent(event({ name }), t.deps);
      expect(result.status).toBe(200);
      expect(t.provider.sent).toHaveLength(0);
      expect(t.store.pending.size).toBe(0);
      expect(t.store.deliveries.size).toBe(0);
      expect(t.logger.entries).toEqual([
        {
          level: 'error',
          event: 'submission.invalid',
          fields: { submission: 'sub-1', fields: ['name'] },
        },
      ]);
      expect(t.logger.serialized()).not.toContain('Meikäläinen');
      expect(t.logger.serialized()).not.toContain('ceo@example.fi');
    },
  );

  it('rejects a phone number containing a line break on the server', async () => {
    const t = setup();
    await handleSubmissionEvent(event({ phone: '040 123\nAihe: muu' }), t.deps);
    expect(t.provider.sent).toHaveLength(0);
    expect(t.logger.entries[0]).toMatchObject({
      event: 'submission.invalid',
      fields: { fields: ['phone'] },
    });
  });

  it('sends a normalised phone number in the notification', async () => {
    const t = setup();
    await handleSubmissionEvent(
      event({ phone: '\u202a+358\u00a040\u00a0123\u00a04567\u202c' }),
      t.deps,
    );
    const notification = t.provider.sent.find((m) => m.tags.includes('contact-notification'));
    expect(notification?.text).toContain('Puhelin: +358 40 123 4567\n');
  });

  it('falls back to a content hash when the submission id is missing', async () => {
    const t = setup();
    await handleSubmissionEvent(event({}, { id: undefined }), t.deps);
    await handleSubmissionEvent(event({}, { id: '../../etc' }), t.deps);
    expect(t.provider.sent).toHaveLength(2); // second event deduplicated by the same hash
    expect(t.logger.entries.some((e) => e.event === 'submission.missing_id')).toBe(true);
  });
});

describe('configuration', () => {
  it('fails without sending and keeps the submission for retry', async () => {
    const t = setup(createMockProvider(), new ConfigError(['BREVO_API_KEY']));
    const result = await handleSubmissionEvent(event(), t.deps);

    expect(result.status).toBe(500);
    expect(t.provider.calls).toHaveLength(0);
    expect(t.store.deliveries.size).toBe(0); // no attempt consumed
    expect(t.store.pending.has('sub-1')).toBe(true);
    expect(t.logger.entries).toContainEqual({
      level: 'error',
      event: 'email.config_invalid',
      fields: { submission: 'sub-1', variables: ['BREVO_API_KEY'] },
    });
  });
});

describe('duplicate events', () => {
  it('sends nothing the second time', async () => {
    const t = setup();
    await handleSubmissionEvent(event(), t.deps);
    const second = await handleSubmissionEvent(event(), t.deps);
    expect(second.status).toBe(200);
    expect(t.provider.calls).toHaveLength(2);
    expect(t.store.pending.size).toBe(0);
  });

  it('do not send while another invocation holds the claim', async () => {
    const t = setup();
    await Promise.all([
      handleSubmissionEvent(event(), t.deps),
      handleSubmissionEvent(event(), t.deps),
    ]);
    expect(t.provider.calls.sort()).toEqual(['confirmation', 'notification']);
  });

  it('take over an expired claim from a crashed invocation', async () => {
    const t = setup();
    await t.store.createDelivery('sub-1', 'notification', {
      state: 'sending',
      attempts: 1,
      updatedAt: START.toISOString(),
      leaseUntil: new Date(START.getTime() + LEASE_MS).toISOString(),
    });

    await handleSubmissionEvent(event(), t.deps);
    expect(t.provider.calls).toEqual(['confirmation']); // claim still valid

    t.advance(LEASE_MS + 1);
    await handleSubmissionEvent(event(), t.deps);
    expect(t.provider.calls).toEqual(['confirmation', 'notification']);
    expect(t.state('sub-1', 'notification')).toMatchObject({ state: 'sent', attempts: 2 });
  });
});

describe('partial failures', () => {
  it('notification succeeds, confirmation fails: only the confirmation is retried', async () => {
    const t = setup(
      createMockProvider({ confirmation: new EmailSendError('server_error', { status: 502 }) }),
    );
    const first = await handleSubmissionEvent(event(), t.deps);

    expect(first.status).toBe(500);
    expect(t.state('sub-1', 'notification')).toMatchObject({ state: 'sent' });
    expect(t.state('sub-1', 'confirmation')).toMatchObject({
      state: 'failed',
      attempts: 1,
      lastError: 'server_error',
    });
    expect(t.store.pending.has('sub-1')).toBe(true);

    t.provider.set('confirmation', 'accept');
    await retryPendingSubmissions(t.deps);
    expect(t.provider.calls).toEqual(['notification', 'confirmation', 'confirmation']);
    expect(t.state('sub-1', 'confirmation')).toMatchObject({ state: 'sent', attempts: 2 });
    expect(t.store.pending.size).toBe(0);
  });

  it('confirmation succeeds, notification fails: only the notification is retried', async () => {
    const t = setup(
      createMockProvider({
        notification: new EmailSendError('rejected', {
          status: 400,
          providerCode: 'invalid_parameter',
        }),
      }),
    );
    await handleSubmissionEvent(event(), t.deps);
    expect(t.state('sub-1', 'notification')).toMatchObject({
      state: 'failed',
      lastError: 'rejected:invalid_parameter',
    });

    // A duplicate event retries only the failed email.
    t.provider.set('notification', 'accept');
    await handleSubmissionEvent(event(), t.deps);
    expect(t.provider.calls.filter((k) => k === 'confirmation')).toHaveLength(1);
    expect(t.provider.calls.filter((k) => k === 'notification')).toHaveLength(2);
  });

  it('Brevo unavailable: both fail, nothing is marked sent, no personal data is logged', async () => {
    const t = setup(
      createMockProvider({
        notification: new EmailSendError('network'),
        confirmation: new EmailSendError('timeout'),
      }),
    );
    const result = await handleSubmissionEvent(event(), t.deps);
    expect(result.status).toBe(500);
    expect(t.state('sub-1', 'notification')?.state).toBe('failed');
    expect(t.state('sub-1', 'confirmation')?.state).toBe('failed');
    expectNoPersonalData(t.logger.serialized());
  });

  it('invalid sender / API key errors are recorded with their code', async () => {
    const t = setup(
      createMockProvider({
        notification: new EmailSendError('unauthorized', { status: 401 }),
        confirmation: new EmailSendError('unauthorized', { status: 401 }),
      }),
    );
    await handleSubmissionEvent(event(), t.deps);
    expect(t.logger.entries.filter((e) => e.event === 'email.failed')).toHaveLength(2);
    expect(t.logger.entries[0]?.fields).toMatchObject({ code: 'unauthorized', status: 401 });
  });

  it('unexpected provider exceptions count as failures', async () => {
    const t = setup(
      createMockProvider({
        confirmation: () => {
          throw new Error('maija@example.com exploded');
        },
      }),
    );
    await handleSubmissionEvent(event(), t.deps);
    expect(t.state('sub-1', 'confirmation')).toMatchObject({
      state: 'failed',
      lastError: 'unknown',
    });
    expectNoPersonalData(t.logger.serialized());
  });

  it('gives up after MAX_ATTEMPTS and deletes the stored copy', async () => {
    const t = setup(createMockProvider({ confirmation: new EmailSendError('server_error') }));
    await handleSubmissionEvent(event(), t.deps);
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      t.advance(60 * 60 * 1000);
      await retryPendingSubmissions(t.deps);
    }
    expect(t.provider.calls.filter((k) => k === 'confirmation')).toHaveLength(MAX_ATTEMPTS);
    expect(t.state('sub-1', 'confirmation')).toMatchObject({
      state: 'abandoned',
      attempts: MAX_ATTEMPTS,
    });
    expect(t.logger.entries.some((e) => e.event === 'email.abandoned')).toBe(true);
    expect(t.store.pending.size).toBe(0);

    await retryPendingSubmissions(t.deps);
    expect(t.provider.calls.filter((k) => k === 'confirmation')).toHaveLength(MAX_ATTEMPTS);
  });
});

describe('scheduled retry', () => {
  it('sends after configuration is fixed', async () => {
    const provider = createMockProvider();
    let config: EmailConfig | Error = new ConfigError(['COMPANY_NOTIFICATION_ADDRESS']);
    const t = setup(provider);
    t.deps.email = () => {
      if (config instanceof Error) throw config;
      return { config, provider };
    };

    await handleSubmissionEvent(event(), t.deps);
    await retryPendingSubmissions(t.deps);
    expect(provider.calls).toHaveLength(0);

    config = TEST_CONFIG;
    const result = await retryPendingSubmissions(t.deps);
    expect(result).toEqual({ processed: 1, completed: 1, expired: 0, deferred: 0 });
    expect(provider.sent).toHaveLength(2);
  });

  it('expires old pending submissions without sending', async () => {
    const t = setup(createMockProvider({ notification: new EmailSendError('server_error') }));
    await handleSubmissionEvent(event(), t.deps);
    t.provider.set('notification', 'accept');
    t.advance(PENDING_MAX_AGE_MS + 1);

    const result = await retryPendingSubmissions(t.deps);
    expect(result.expired).toBe(1);
    expect(t.provider.calls).toEqual(['notification', 'confirmation']);
    expect(t.state('sub-1', 'notification')?.state).toBe('abandoned');
    expect(t.state('sub-1', 'confirmation')?.state).toBe('sent');
    expect(t.store.pending.size).toBe(0);
  });

  it('stops starting new submissions when the time budget is used up', async () => {
    const t = setup(createMockProvider({ confirmation: new EmailSendError('server_error') }));
    await handleSubmissionEvent(event(), t.deps);
    await handleSubmissionEvent(event({}, { id: 'sub-2' }), t.deps);
    t.provider.set('confirmation', 'accept');
    const callsBefore = t.provider.calls.length;

    const result = await retryPendingSubmissions(t.deps, { budgetMs: 0 });
    expect(result).toEqual({ processed: 0, completed: 0, expired: 0, deferred: 2 });
    expect(t.provider.calls).toHaveLength(callsBefore);
    expect(t.logger.entries.some((e) => e.event === 'retry.budget_exhausted')).toBe(true);

    // The next run picks them up; already accepted notifications are not resent.
    await retryPendingSubmissions(t.deps);
    expect(t.provider.calls.slice(callsBefore)).toEqual(['confirmation', 'confirmation']);
    expect(t.store.pending.size).toBe(0);
  });

  it('does not re-log emails that are already abandoned when expiring', async () => {
    const t = setup(createMockProvider({ confirmation: new EmailSendError('server_error') }));
    await handleSubmissionEvent(event(), t.deps);
    await t.store.putDelivery('sub-1', 'confirmation', {
      state: 'abandoned',
      attempts: MAX_ATTEMPTS,
      updatedAt: START.toISOString(),
    });
    t.advance(PENDING_MAX_AGE_MS + 1);
    await retryPendingSubmissions(t.deps);
    expect(t.logger.entries.filter((e) => e.event === 'email.abandoned')).toHaveLength(0);
    expect(t.store.pending.size).toBe(0);
  });

  it('does nothing when there is nothing pending', async () => {
    const t = setup();
    expect(await retryPendingSubmissions(t.deps)).toEqual({
      processed: 0,
      completed: 0,
      expired: 0,
      deferred: 0,
    });
  });
});
