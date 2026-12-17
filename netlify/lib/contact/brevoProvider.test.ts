// @vitest-environment node
import { BrevoError, BrevoTimeoutError } from '@getbrevo/brevo';
import { describe, expect, it, vi } from 'vitest';
import { createBrevoProvider, toSendError, type BrevoTransactionalApi } from './brevoProvider';
import { EmailSendError, type EmailMessage } from './emailProvider';

const message: EmailMessage = {
  from: { email: 'noreply@mail.example.test', name: 'ROKZY EVENTS' },
  to: { email: 'visitor@example.com', name: 'V'.repeat(90) },
  replyTo: { email: 'contact@example.test' },
  subject: 'Subject',
  html: '<p>Hi</p>',
  text: 'Hi',
  tags: ['contact-confirmation'],
};

function fakeClient(impl: () => Promise<unknown>) {
  const sendTransacEmail = vi.fn(impl);
  const client = { transactionalEmails: { sendTransacEmail } } as unknown as BrevoTransactionalApi;
  return { client, sendTransacEmail };
}

describe('Brevo provider', () => {
  it('maps the message to a transactional email request without SDK retries', async () => {
    const { client, sendTransacEmail } = fakeClient(async () => ({ messageId: '<m1@brevo>' }));
    const result = await createBrevoProvider('key', client).send(message);

    expect(result).toEqual({ messageId: '<m1@brevo>' });
    expect(sendTransacEmail).toHaveBeenCalledWith(
      {
        sender: { email: 'noreply@mail.example.test', name: 'ROKZY EVENTS' },
        to: [{ email: 'visitor@example.com', name: 'V'.repeat(70) }],
        replyTo: { email: 'contact@example.test' },
        subject: 'Subject',
        htmlContent: '<p>Hi</p>',
        textContent: 'Hi',
        tags: ['contact-confirmation'],
      },
      { timeoutInSeconds: 8, maxRetries: 0 },
    );
  });

  it('throws an EmailSendError on API errors', async () => {
    const { client } = fakeClient(async () => {
      throw new BrevoError({
        statusCode: 400,
        body: { code: 'invalid_parameter', message: 'visitor@example.com is invalid' },
      });
    });
    const error = await createBrevoProvider('key', client)
      .send(message)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EmailSendError);
    expect(error).toMatchObject({
      code: 'rejected',
      status: 400,
      providerCode: 'invalid_parameter',
    });
    expect(String((error as Error).message)).not.toContain('visitor@example.com');
  });
});

describe('toSendError', () => {
  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [400, 'rejected'],
    [429, 'rate_limited'],
    [503, 'server_error'],
  ])('maps HTTP %i to %s', (statusCode, code) => {
    expect(toSendError(new BrevoError({ statusCode })).code).toBe(code);
  });

  it('maps timeouts, network and unknown errors', () => {
    expect(toSendError(new BrevoTimeoutError('timed out')).code).toBe('timeout');
    expect(toSendError(new TypeError('fetch failed')).code).toBe('network');
    expect(toSendError('boom').code).toBe('unknown');
  });
});
