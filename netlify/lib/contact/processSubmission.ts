import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  CONTACT_FORM_NAME,
  contactSubmissionSchema,
  HONEYPOT_FIELD,
  type ContactSubmission,
} from '../../../src/features/contact/contactSchema';
import { ConfigError, type EmailConfig } from './config';
import type { DeliveryRecord, DeliveryStore } from './deliveryStore';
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
 * - `in-progress`: another invocation holds the claim
 * - `failed`: this attempt failed; will be retried
 * - `abandoned`: attempts exhausted; needs manual follow-up
 */
export type DeliveryOutcome = 'sent' | 'already-sent' | 'in-progress' | 'failed' | 'abandoned';

export interface DeliveryDeps {
  store: DeliveryStore;
  /** Loads configuration and the provider. Throws `ConfigError` when misconfigured. */
  email: () => { config: EmailConfig; provider: EmailProvider };
  logger: Logger;
  now?: () => Date;
}

type Claim = { claimed: true; attempt: number } | { claimed: false; outcome: DeliveryOutcome };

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
  });

  const existing = await store.getDelivery(id, kind);
  if (!existing) {
    const created = await store.createDelivery(id, kind, sending(1));
    return created ? { claimed: true, attempt: 1 } : { claimed: false, outcome: 'in-progress' };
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
    if (record.leaseUntil && Date.parse(record.leaseUntil) > now.getTime()) {
      return { claimed: false, outcome: 'in-progress' };
    }
    // The previous invocation stopped mid-send. Brevo may or may not have accepted that
    // email; resending is preferred over losing an enquiry (at-least-once delivery).
    logger.warn('email.lease_expired', { submission: id, kind, attempt: record.attempts });
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    await store.updateDelivery(
      id,
      kind,
      { ...record, state: 'abandoned', leaseUntil: undefined, updatedAt: now.toISOString() },
      existing.etag,
    );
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
  return updated ? { claimed: true, attempt } : { claimed: false, outcome: 'in-progress' };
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
    await store.putDelivery(id, kind, {
      state: exhausted ? 'abandoned' : 'failed',
      attempts: claim.attempt,
      updatedAt: new Date().toISOString(),
      lastError: code,
    });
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
  await store.putDelivery(id, kind, {
    state: 'sent',
    attempts: claim.attempt,
    updatedAt: new Date().toISOString(),
    ...(messageId ? { messageId } : {}),
  });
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

  const [notification, confirmation] = await Promise.all(
    EMAIL_KINDS.map((kind) => deliverOne(kind, id, submission, config, provider, deps, now)),
  );
  const outcomes = { notification: notification!, confirmation: confirmation! };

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
    const failed = Object.values(outcomes).includes('failed');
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
  /** Pending submissions left for the next run because the time budget ran out. */
  deferred: number;
}

/**
 * Retries emails of pending submissions (those not yet fully delivered). Submissions
 * older than `PENDING_MAX_AGE_MS` are given up on and their stored copy deleted; the
 * enquiry itself remains in Netlify Forms.
 */
export async function retryPendingSubmissions(
  deps: DeliveryDeps,
  { budgetMs = RETRY_TIME_BUDGET_MS }: { budgetMs?: number } = {},
): Promise<RetryResult> {
  const { store, logger } = deps;
  const now = deps.now?.() ?? new Date();
  // Wall-clock time, independent of the injectable `now` used for record timestamps.
  const startedAt = Date.now();
  const result: RetryResult = { processed: 0, completed: 0, expired: 0, deferred: 0 };

  const ids = await store.listPendingIds();
  for (const [index, id] of ids.entries()) {
    if (Date.now() - startedAt >= budgetMs) {
      result.deferred = ids.length - index;
      logger.warn('retry.budget_exhausted', { count: result.deferred });
      break;
    }
    const pending = await store.getPending(id);
    if (!pending) continue;
    result.processed += 1;

    if (now.getTime() - Date.parse(pending.receivedAt) > PENDING_MAX_AGE_MS) {
      for (const kind of EMAIL_KINDS) {
        const existing = await store.getDelivery(id, kind);
        const state = existing?.value.state;
        if (state === 'sent' || state === 'abandoned') continue;
        await store.putDelivery(id, kind, {
          state: 'abandoned',
          attempts: existing?.value.attempts ?? 0,
          updatedAt: now.toISOString(),
          ...(existing?.value.lastError ? { lastError: existing.value.lastError } : {}),
        });
        logger.error('email.abandoned', { submission: id, kind, code: 'expired' });
      }
      await store.deletePending(id);
      result.expired += 1;
      continue;
    }

    try {
      const outcomes = await deliverSubmission(id, pending.submission, deps);
      if (Object.values(outcomes).every((outcome) => FINAL.includes(outcome))) {
        result.completed += 1;
      }
    } catch (error) {
      if (error instanceof ConfigError) {
        logger.error('email.config_invalid', { variables: error.variables });
        break; // Every other submission would fail the same way.
      }
      logger.error('retry.processing_error', {
        submission: id,
        code: error instanceof Error ? error.name : 'unknown',
      });
    }
  }

  logger.info('retry.finished', { count: result.processed });
  return result;
}
