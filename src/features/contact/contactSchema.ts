import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from '../../i18n/languages';
import { CONTACT_SUBJECTS } from './data/contactSubjects';

/**
 * Contact form validation, shared by the React form and the `submission-created`
 * Netlify Function. Keep this module free of browser/React imports: it is bundled
 * into the server-side function.
 *
 * Messages are language-independent error codes (`ContactErrorCode`); the client maps
 * them to localised text, the server only logs which fields failed.
 */

/** Netlify Forms form name. Must match the static blueprint in `index.html`. */
export const CONTACT_FORM_NAME = 'contact';

/** Honeypot field (`netlify-honeypot`). Real visitors never see or fill it. */
export const HONEYPOT_FIELD = 'bot-field';

/**
 * Every field the React form posts, besides `form-name`. The static blueprint in
 * `index.html` must declare exactly these names (enforced by a unit test).
 */
export const CONTACT_FORM_FIELDS = [
  'name',
  'email',
  'phone',
  'subject',
  'message',
  'language',
  HONEYPOT_FIELD,
] as const;

export const CONTACT_FIELD_LIMITS = {
  name: 100,
  // RFC 5321 maximum path length.
  email: 254,
  phone: 30,
  message: 5000,
} as const;

export type ContactErrorCode =
  'required' | 'tooLong' | 'invalidEmail' | 'invalidPhone' | 'invalidCharacters';

const SUBJECT_IDS = CONTACT_SUBJECTS.map((subject) => subject.id) as [
  (typeof CONTACT_SUBJECTS)[number]['id'],
  ...(typeof CONTACT_SUBJECTS)[number]['id'][],
];

/**
 * Name characters. The name ends up in email subjects and display names, so it rejects
 * control characters (\p{Cc}: tab, line breaks, C1 controls), format characters
 * (\p{Cf}: bidirectional overrides and isolates, direction marks, zero-width space,
 * word joiner, BOM, soft hyphen) and Unicode line/paragraph separators. ZWNJ and ZWJ
 * (U+200C/U+200D) stay allowed: Persian and Indic names and emoji sequences need them.
 * `<`, `>` and `@` are rejected so a name cannot pose as an address
 * ("CEO <ceo@example.fi>") in display names.
 */
const NAME = /^(?:[\u200c\u200d]|[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>@])*$/u;
// Multi-line text: allow tab and newline only.
// eslint-disable-next-line no-control-regex
const MULTI_LINE = /^[^\u0000-\u0008\u000b-\u001f\u007f]*$/;
// Digits, ordinary spaces, ( ) . - and an optional leading +. No tabs or line breaks.
const PHONE = /^\+?[\d ().-]*$/;
// Copied phone numbers often contain no-break spaces or invisible direction marks.
const PHONE_SPACES = /[\u00a0\u2007\u202f]/g;
const DIRECTION_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const normalizePhone = (value: string) =>
  value.replace(PHONE_SPACES, ' ').replace(DIRECTION_MARKS, '');

const requiredText = (max: number) =>
  z
    .string({ error: 'required' })
    .trim()
    .min(1, { error: 'required', abort: true })
    .max(max, { error: 'tooLong', abort: true });

export const contactFormSchema = z.object({
  name: requiredText(CONTACT_FIELD_LIMITS.name).regex(NAME, {
    error: 'invalidCharacters',
  }),
  email: requiredText(CONTACT_FIELD_LIMITS.email).regex(z.regexes.email, {
    error: 'invalidEmail',
  }),
  phone: z
    .string()
    // Normalise first, so the length limit and the format apply to the cleaned value.
    .transform(normalizePhone)
    .pipe(
      z
        .string()
        .trim()
        .max(CONTACT_FIELD_LIMITS.phone, { error: 'tooLong', abort: true })
        .regex(PHONE, { error: 'invalidPhone' }),
    )
    .optional()
    .default(''),
  subject: z.enum(SUBJECT_IDS, { error: 'required' }),
  message: z
    .string({ error: 'required' })
    // Browsers submit textarea line breaks as CRLF; normalise before measuring.
    .transform((value) => value.replace(/\r\n?/g, '\n').trim())
    .pipe(
      z
        .string()
        .min(1, { error: 'required', abort: true })
        .max(CONTACT_FIELD_LIMITS.message, { error: 'tooLong', abort: true })
        .regex(MULTI_LINE, { error: 'invalidCharacters' }),
    ),
});

export type ContactFormInput = z.input<typeof contactFormSchema>;
export type ContactFormData = z.output<typeof contactFormSchema>;
export type ContactField = keyof ContactFormData;

/** Server-side: the form data plus the page language, which selects the confirmation language. */
export const contactSubmissionSchema = contactFormSchema.extend({
  language: z.enum(SUPPORTED_LANGUAGES, { error: 'required' }),
});

export type ContactSubmission = z.output<typeof contactSubmissionSchema>;

export type ContactFieldErrors = Partial<Record<ContactField, ContactErrorCode>>;

/** First error code per field, for display next to each field. */
export function fieldErrors(error: z.ZodError): ContactFieldErrors {
  const result: ContactFieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in result)) {
      result[field as ContactField] = issue.message as ContactErrorCode;
    }
  }
  return result;
}
