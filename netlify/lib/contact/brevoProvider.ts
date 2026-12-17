import { BrevoClient, BrevoError, BrevoTimeoutError } from '@getbrevo/brevo';
import {
  EmailSendError,
  type EmailAddress,
  type EmailMessage,
  type EmailProvider,
  type SendErrorCode,
} from './emailProvider';

/**
 * Per-request timeout. Two sends run in parallel inside one function invocation, so
 * this has to stay well within the function's own execution limit.
 */
const TIMEOUT_SECONDS = 8;

/**
 * The SDK retries 408/429/5xx by default. Brevo has no idempotency key for
 * `sendTransacEmail`, so an automatic retry after a timeout could send the email twice.
 * Retries are instead handled by the delivery records (see `processSubmission.ts`),
 * which are aware of what has already been accepted.
 */
const MAX_RETRIES = 0;

// Brevo limits display names to 70 characters.
const NAME_LIMIT = 70;

const address = ({ email, name }: EmailAddress) =>
  name ? { email, name: name.slice(0, NAME_LIMIT) } : { email };

function providerCode(body: unknown): string | undefined {
  if (body && typeof body === 'object' && 'code' in body && typeof body.code === 'string') {
    // Brevo codes are short identifiers; cap the length in case a body is unexpected.
    return body.code.slice(0, 64);
  }
  return undefined;
}

function classify(status: number | undefined): SendErrorCode {
  if (status === undefined) return 'network';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 408) return 'timeout';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server_error';
  if (status >= 400) return 'rejected';
  return 'unknown';
}

/** Maps any thrown value to an `EmailSendError` without carrying over message text. */
export function toSendError(error: unknown): EmailSendError {
  if (error instanceof EmailSendError) return error;
  if (error instanceof BrevoTimeoutError) return new EmailSendError('timeout');
  if (error instanceof BrevoError) {
    return new EmailSendError(classify(error.statusCode), {
      status: error.statusCode,
      providerCode: providerCode(error.body),
    });
  }
  if (error instanceof TypeError) return new EmailSendError('network');
  return new EmailSendError('unknown');
}

/** Minimal surface of `BrevoClient` used here, so tests can inject a fake. */
export interface BrevoTransactionalApi {
  transactionalEmails: Pick<BrevoClient['transactionalEmails'], 'sendTransacEmail'>;
}

export function createBrevoProvider(
  apiKey: string,
  client: BrevoTransactionalApi = new BrevoClient({
    apiKey,
    timeoutInSeconds: TIMEOUT_SECONDS,
    maxRetries: MAX_RETRIES,
  }),
): EmailProvider {
  return {
    async send(message: EmailMessage) {
      try {
        const response = await client.transactionalEmails.sendTransacEmail(
          {
            sender: address(message.from),
            to: [address(message.to)],
            replyTo: address(message.replyTo),
            subject: message.subject,
            htmlContent: message.html,
            textContent: message.text,
            tags: message.tags,
          },
          { timeoutInSeconds: TIMEOUT_SECONDS, maxRetries: MAX_RETRIES },
        );
        return { messageId: response.messageId ?? response.messageIds?.[0] ?? null };
      } catch (error) {
        throw toSendError(error);
      }
    },
  };
}
