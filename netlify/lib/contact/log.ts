/**
 * Structured logging for the contact email functions.
 *
 * Privacy rule: never log names, email addresses, phone numbers, message contents or
 * provider error messages (which can echo addresses). Log only event names, the
 * Netlify submission id, the email kind and machine-readable codes. The types below
 * only allow those fields.
 */
export type EmailKind = 'notification' | 'confirmation';

export interface LogFields {
  submission?: string;
  kind?: EmailKind;
  code?: string;
  status?: number;
  attempt?: number;
  fields?: string[];
  variables?: string[];
  messageId?: string;
  count?: number;
}

export interface Logger {
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
}

const write =
  (method: 'info' | 'warn' | 'error') =>
  (event: string, fields: LogFields = {}) =>
    console[method](JSON.stringify({ event, ...fields }));

export const consoleLogger: Logger = {
  info: write('info'),
  warn: write('warn'),
  error: write('error'),
};
