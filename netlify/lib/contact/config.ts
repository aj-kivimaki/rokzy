import { z } from 'zod';

/**
 * Server-side email configuration from Netlify environment variables. Values are
 * never logged; on failure only the names of the missing/invalid variables are.
 */
export interface EmailConfig {
  provider: 'brevo';
  brevoApiKey: string;
  from: { email: string; name: string };
  /** Reply-To for visitor confirmations: the company's real contact address. */
  replyTo: string;
  companyNotificationAddress: string;
  /** Absolute https URL of the public site, shown in the email footer. */
  publicSiteUrl: string;
  /** Absolute https URL of a hosted PNG logo; the footer shows a text wordmark without it. */
  logoUrl: string | null;
}

const email = z.string().trim().regex(z.regexes.email);
const httpsUrl = z
  .string()
  .trim()
  .url()
  .refine((value) => value.startsWith('https://'));
const optional = (schema: z.ZodType<string>) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const envSchema = z.object({
  EMAIL_PROVIDER: z.literal('brevo'),
  BREVO_API_KEY: z.string().trim().min(1),
  EMAIL_FROM_ADDRESS: email,
  EMAIL_FROM_NAME: optional(z.string().trim().min(1).max(70)),
  EMAIL_REPLY_TO_ADDRESS: email,
  COMPANY_NOTIFICATION_ADDRESS: email,
  PUBLIC_SITE_URL: httpsUrl,
  EMAIL_LOGO_URL: optional(httpsUrl),
});

export class ConfigError extends Error {
  readonly variables: string[];
  constructor(variables: string[]) {
    super(`Invalid or missing email configuration: ${variables.join(', ')}`);
    this.name = 'ConfigError';
    this.variables = variables;
  }
}

export function loadEmailConfig(env: Record<string, string | undefined>): EmailConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
    throw new ConfigError(names);
  }
  const value = result.data;
  return {
    provider: value.EMAIL_PROVIDER,
    brevoApiKey: value.BREVO_API_KEY,
    from: { email: value.EMAIL_FROM_ADDRESS, name: value.EMAIL_FROM_NAME ?? 'ROKZY EVENTS' },
    replyTo: value.EMAIL_REPLY_TO_ADDRESS,
    companyNotificationAddress: value.COMPANY_NOTIFICATION_ADDRESS,
    publicSiteUrl: value.PUBLIC_SITE_URL.replace(/\/+$/, ''),
    logoUrl: value.EMAIL_LOGO_URL ?? null,
  };
}
