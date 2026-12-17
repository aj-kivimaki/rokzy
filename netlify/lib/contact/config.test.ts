// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ConfigError, loadEmailConfig } from './config';

const env = {
  EMAIL_PROVIDER: 'brevo',
  BREVO_API_KEY: 'xkeysib-test',
  EMAIL_FROM_ADDRESS: 'noreply@mail.example.test',
  EMAIL_FROM_NAME: '',
  EMAIL_REPLY_TO_ADDRESS: 'contact@example.test',
  COMPANY_NOTIFICATION_ADDRESS: 'company@example.test',
  PUBLIC_SITE_URL: 'https://example.test/',
  EMAIL_LOGO_URL: '',
};

describe('loadEmailConfig', () => {
  it('loads a valid configuration with defaults', () => {
    expect(loadEmailConfig(env)).toEqual({
      provider: 'brevo',
      brevoApiKey: 'xkeysib-test',
      from: { email: 'noreply@mail.example.test', name: 'ROKZY EVENTS' },
      replyTo: 'contact@example.test',
      companyNotificationAddress: 'company@example.test',
      publicSiteUrl: 'https://example.test',
      logoUrl: null,
    });
  });

  it('reports missing variables by name only', () => {
    try {
      loadEmailConfig({ ...env, BREVO_API_KEY: undefined, COMPANY_NOTIFICATION_ADDRESS: '' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).variables).toEqual([
        'BREVO_API_KEY',
        'COMPANY_NOTIFICATION_ADDRESS',
      ]);
      expect((error as Error).message).not.toContain('xkeysib');
    }
  });

  it.each([
    ['EMAIL_PROVIDER', 'resend'],
    ['EMAIL_FROM_ADDRESS', 'not-an-address'],
    ['PUBLIC_SITE_URL', 'http://example.test'],
    ['EMAIL_LOGO_URL', 'http://example.test/logo.png'],
  ])('rejects an invalid %s', (name, value) => {
    expect(() => loadEmailConfig({ ...env, [name]: value })).toThrow(ConfigError);
  });
});
