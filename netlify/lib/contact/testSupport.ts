import type { ContactSubmission } from '../../../src/features/contact/contactSchema';
import type { EmailConfig } from './config';
import { EmailSendError, type EmailMessage, type EmailProvider } from './emailProvider';
import type { EmailKind, LogFields, Logger } from './log';

/** Test helpers. Never imported by function code; nothing here sends real email. */

export const TEST_CONFIG: EmailConfig = {
  provider: 'brevo',
  brevoApiKey: 'test-key',
  from: { email: 'noreply@mail.example.test', name: 'ROKZY EVENTS' },
  replyTo: 'contact@example.test',
  companyNotificationAddress: 'company@example.test',
  publicSiteUrl: 'https://example.test',
  logoUrl: null,
};

export const SUBMISSION: ContactSubmission = {
  name: 'Maija Meikäläinen',
  email: 'maija@example.com',
  phone: '+358 40 123 4567',
  subject: 'live-lauteet',
  message: 'Hei!\nHaluaisimme tilata keikan.',
  language: 'fi',
};

export type MockBehaviour = 'accept' | EmailSendError | ((message: EmailMessage) => never);

/** Mock provider recording sent messages; behaviour configurable per email kind. */
export function createMockProvider(
  behaviour: Partial<Record<EmailKind, MockBehaviour>> = {},
): EmailProvider & { sent: EmailMessage[]; calls: EmailKind[]; set: typeof setBehaviour } {
  const current = { ...behaviour };
  const sent: EmailMessage[] = [];
  const calls: EmailKind[] = [];
  function setBehaviour(kind: EmailKind, value: MockBehaviour) {
    current[kind] = value;
  }
  return {
    sent,
    calls,
    set: setBehaviour,
    async send(message) {
      const kind: EmailKind = message.tags.includes('contact-notification')
        ? 'notification'
        : 'confirmation';
      calls.push(kind);
      const action = current[kind] ?? 'accept';
      if (action instanceof EmailSendError) throw action;
      if (typeof action === 'function') action(message);
      sent.push(message);
      return { messageId: `<${kind}-${sent.length}@test>` };
    },
  };
}

export interface LogEntry {
  level: 'info' | 'warn' | 'error';
  event: string;
  fields: LogFields;
}

export function createTestLogger(): Logger & { entries: LogEntry[]; serialized: () => string } {
  const entries: LogEntry[] = [];
  const log =
    (level: LogEntry['level']) =>
    (event: string, fields: LogFields = {}) =>
      entries.push({ level, event, fields });
  return {
    entries,
    serialized: () => JSON.stringify(entries),
    info: log('info'),
    warn: log('warn'),
    error: log('error'),
  };
}
