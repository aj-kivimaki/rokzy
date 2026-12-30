/**
 * The root URL language redirect: `/` and `/index.html` → 302 `/fi` or `/en`, decided per
 * request. This is the only implementation in production (there are no `/` rules in
 * netlify.toml any more). scripts/serve-dist.mjs runs this same module for the e2e tests.
 *
 * Why an edge function: the earlier Netlify `Language` redirect rules had their 302
 * cached by the CDN and served to visitors with a different cookie or browser language.
 * Edge functions run before redirect rules and static files, and their responses are not
 * cached unless `cache: "manual"` is set (deliberately not set here). The cache headers
 * below say the same thing explicitly, to the CDN and to browsers.
 *
 * Priority (README "How routing and language work"):
 * 1. the `nf_lang` cookie, only if exactly `fi` or `en` (written by the language
 *    switcher, src/utils/languagePreference.ts); anything else is ignored;
 * 2. the FIRST `Accept-Language` entry: `fi`/`fi-*` → fi, `en`/`en-*` → en;
 * 3. Finnish.
 * The query string is kept. Self-contained (no imports) so Netlify's Deno bundler and
 * Node load it the same way.
 */

const SUPPORTED_LANGUAGES = ['fi', 'en'] as const;
type Language = (typeof SUPPORTED_LANGUAGES)[number];
const DEFAULT_LANGUAGE: Language = 'fi';
const LANGUAGE_COOKIE_NAME = 'nf_lang';

const isLanguage = (value: string): value is Language =>
  (SUPPORTED_LANGUAGES as readonly string[]).includes(value);

/** The `nf_lang` cookie's value if it is exactly `fi` or `en`, otherwise null. */
export function cookieLanguage(cookieHeader: string | null): Language | null {
  for (const part of (cookieHeader ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1 || part.slice(0, separator).trim() !== LANGUAGE_COOKIE_NAME) continue;
    const value = part.slice(separator + 1).trim();
    return isLanguage(value) ? value : null;
  }
  return null;
}

/** Primary subtag of the first Accept-Language entry, if supported (quality values ignored). */
export function acceptLanguage(header: string | null): Language | null {
  const first = (header ?? '').split(',')[0]?.split(';')[0]?.trim().toLowerCase() ?? '';
  const primary = first.split('-')[0] ?? '';
  return isLanguage(primary) ? primary : null;
}

/** Redirect target for a request to `/` or `/index.html`, query string included. */
export function rootRedirectLocation(request: Request): string {
  const language =
    cookieLanguage(request.headers.get('cookie')) ??
    acceptLanguage(request.headers.get('accept-language')) ??
    DEFAULT_LANGUAGE;
  return `/${language}${new URL(request.url).search}`;
}

export default function rootLanguageRedirect(request: Request): Response | undefined {
  // GET and HEAD only. Filtered here because Netlify's `method` config does not accept
  // HEAD. `undefined` continues the request chain, so other methods (e.g. a stray POST)
  // are handled as before.
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  return new Response(null, {
    status: 302,
    headers: {
      // Relative, so it stays on the same host (deploy previews, branch deploys).
      Location: rootRedirectLocation(request),
      // Per-visitor answer: never stored by the browser, a shared cache or Netlify's CDN.
      'Cache-Control': 'private, no-store',
      'Netlify-CDN-Cache-Control': 'no-store',
    },
  });
}

export const config = {
  // URLPattern paths without wildcards match exactly: /fi, /en and deeper paths are not
  // matched. No `method` here: it cannot list HEAD (see the handler).
  path: ['/', '/index.html'],
};
