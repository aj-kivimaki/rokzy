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

// Single-line fields end up in email headers and subjects: no line breaks or control characters.
// eslint-disable-next-line no-control-regex
const SINGLE_LINE = /^[^\u0000-\u001f\u007f]*$/;
// Multi-line text: allow tab and newline only.
// eslint-disable-next-line no-control-regex
const MULTI_LINE = /^[^\u0000-\u0008\u000b-\u001f\u007f]*$/;
const PHONE = /^\+?[\d\s().-]*$/;

const requiredText = (max: number) =>
  z
    .string({ error: 'required' })
    .trim()
    .min(1, { error: 'required', abort: true })
    .max(max, { error: 'tooLong', abort: true });

export const contactFormSchema = z.object({
  name: requiredText(CONTACT_FIELD_LIMITS.name).regex(SINGLE_LINE, {
    error: 'invalidCharacters',
  }),
  email: requiredText(CONTACT_FIELD_LIMITS.email).regex(z.regexes.email, {
    error: 'invalidEmail',
  }),
  phone: z
    .string()
    .trim()
    .max(CONTACT_FIELD_LIMITS.phone, { error: 'tooLong', abort: true })
    .regex(PHONE, { error: 'invalidPhone' })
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
