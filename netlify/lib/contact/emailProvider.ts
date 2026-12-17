/**
 * Minimal email-provider seam. Brevo is the selected provider (`brevoProvider.ts`);
 * the interface exists so the delivery logic can be tested with a mock that never
 * sends real email.
 */
export interface EmailAddress {
  email: string;
  name?: string;
}

export interface EmailMessage {
  from: EmailAddress;
  to: EmailAddress;
  replyTo: EmailAddress;
  subject: string;
  html: string;
  text: string;
  /** Provider-side tags for filtering logs; never personal data. */
  tags: string[];
}

export interface SendResult {
  /** Provider message id. Acceptance by the provider, not proof of inbox delivery. */
  messageId: string | null;
}

/**
 * Machine-readable failure reason. Safe to log and to store in delivery records.
 * - `unauthorized` / `forbidden`: API key or account/IP restriction problem
 * - `rejected`: the provider refused the request (e.g. unverified sender, invalid address)
 * - `rate_limited`, `server_error`, `timeout`, `network`: likely transient
 */
export type SendErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'rejected'
  | 'rate_limited'
  | 'server_error'
  | 'timeout'
  | 'network'
  | 'unknown';

export class EmailSendError extends Error {
  readonly code: SendErrorCode;
  readonly status?: number;
  /** Provider's own error code (e.g. Brevo `invalid_parameter`); never its message text. */
  readonly providerCode?: string;

  constructor(code: SendErrorCode, options: { status?: number; providerCode?: string } = {}) {
    super(`Email provider error: ${code}`);
    this.name = 'EmailSendError';
    this.code = code;
    this.status = options.status;
    this.providerCode = options.providerCode;
  }
}

export interface EmailProvider {
  /** Resolves only once the provider has accepted the message; throws `EmailSendError` otherwise. */
  send(message: EmailMessage): Promise<SendResult>;
}
