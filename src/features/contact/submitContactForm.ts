import type { Language } from '../../i18n/languages';
import { CONTACT_FORM_NAME, HONEYPOT_FIELD, type ContactFormData } from './contactSchema';

const SUBMIT_TIMEOUT_MS = 15_000;

/**
 * Path the submission is POSTed to. Netlify Forms accepts AJAX submissions of
 * client-rendered forms on any path of the site; `form-name` in the body selects the
 * form. `/fi` is a real prerendered page (`dist/fi.html`, 200, never redirected) that
 * carries the blueprint like every page. It is deliberately not `/`: the root URL is
 * meant to get forced language redirects, and a redirected POST is followed by `fetch`
 * as a GET that returns 200, which would look like a successful submission.
 * `scripts/serve-dist.mjs` accepts POSTs on this path only.
 */
export const CONTACT_FORM_ENDPOINT = '/fi';

/**
 * Posts the contact form to Netlify Forms as `application/x-www-form-urlencoded`
 * (Netlify Forms does not accept JSON). Resolves once Netlify has accepted the
 * submission; rejects on network errors, timeouts and non-2xx responses.
 *
 * Email delivery happens later, server-side, in the `submission-created` function.
 */
export async function submitContactForm(data: ContactFormData, language: Language): Promise<void> {
  const body = new URLSearchParams({
    'form-name': CONTACT_FORM_NAME,
    name: data.name,
    email: data.email,
    phone: data.phone,
    subject: data.subject,
    message: data.message,
    language,
    // Always empty: the form never posts when the honeypot is filled.
    [HONEYPOT_FIELD]: '',
  });

  const response = await fetch(CONTACT_FORM_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(SUBMIT_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Form submission failed with status ${response.status}`);
}
