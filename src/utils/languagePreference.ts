import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../i18n/languages';

export const LANGUAGE_STORAGE_KEY = 'rokzy.language';

/**
 * Cookie holding the visitor's manually chosen language (`fi` or `en`), and nothing else.
 * The name is Netlify's: `nf_lang` overrides the browser language that Netlify's
 * `Language` redirect condition sees, so the forced `/` redirects in netlify.toml honour
 * the choice before any JavaScript runs. scripts/serve-dist.mjs mirrors this locally.
 */
export const LANGUAGE_COOKIE_NAME = 'nf_lang';

/** One year. Renewed whenever the visitor switches language. */
const LANGUAGE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** The `nf_lang` value in a `Cookie` header / `document.cookie` string, if supported. */
export function parseLanguageCookie(cookieHeader: string | null | undefined): Language | null {
  for (const part of (cookieHeader ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1 || part.slice(0, separator).trim() !== LANGUAGE_COOKIE_NAME) continue;
    const value = part.slice(separator + 1).trim();
    return isLanguage(value) ? value : null;
  }
  return null;
}

/** `Set-Cookie`/`document.cookie` string for the language cookie. */
export function serializeLanguageCookie(language: Language, secure: boolean): string {
  return [
    `${LANGUAGE_COOKIE_NAME}=${language}`,
    'Path=/',
    `Max-Age=${LANGUAGE_COOKIE_MAX_AGE_SECONDS}`,
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

function readCookieLanguage(): Language | null {
  try {
    return parseLanguageCookie(document.cookie);
  } catch {
    return null;
  }
}

function writeCookieLanguage(language: Language): void {
  try {
    document.cookie = serializeLanguageCookie(language, window.location.protocol === 'https:');
  } catch {
    // Cookies disabled: the root redirect falls back to the browser language.
  }
}

function readStoredLanguage(): Language | null {
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Reads the visitor's manually chosen language: the `nf_lang` cookie first (what the
 * Netlify redirect uses), then localStorage (choices saved before the cookie existed).
 * Either can be unavailable (private mode, blocked).
 */
export function getSavedLanguage(): Language | null {
  return readCookieLanguage() ?? readStoredLanguage();
}

/** Saves a manual language choice to both the cookie and localStorage. */
export function saveLanguage(language: Language): void {
  writeCookieLanguage(language);
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Preference simply isn't persisted there; navigation still works.
  }
}

/**
 * Copies a choice saved only in localStorage (before the cookie existed) into the cookie,
 * so the server-side `/` redirect honours it on the next visit. No-op otherwise: it never
 * creates a cookie for a visitor who has not chosen a language.
 *
 * Known limitation: the first `/` request after the cookie was introduced is redirected
 * by Netlify before any JavaScript runs, so it follows Accept-Language. The landing page
 * is deliberately not switched afterwards (that would override the URL, the source of
 * truth for language, and add a second redirect); the cookie fixes every later visit.
 */
export function migrateSavedLanguageToCookie(): void {
  if (readCookieLanguage()) return;
  const stored = readStoredLanguage();
  if (stored) writeCookieLanguage(stored);
}

/**
 * Maps a browser language tag ("fi-FI", "en-GB", "sv") to a supported language.
 * Only the primary subtag matters.
 */
export function matchBrowserLanguage(tag: string): Language | null {
  const primary = tag.trim().toLowerCase().split('-')[0];
  return isLanguage(primary) ? primary : null;
}

/**
 * Root (`/`) language resolution, per the requirements specification:
 * 1. saved preference, 2. the browser's primary language if Finnish or English, 3. Finnish.
 *
 * Only the primary browser language is considered ("other languages → /fi"), so a visitor
 * with ["sv", "en"] gets Finnish. See README "Open decisions".
 *
 * In production Netlify answers `/` with a 302 before this runs (netlify.toml); this is
 * the client-side equivalent for `npm run dev` and in-app navigation to `/`.
 */
export function resolveInitialLanguage(
  saved: Language | null,
  browserLanguages: readonly string[],
): Language {
  if (saved) return saved;
  const primary = browserLanguages[0];
  return (primary && matchBrowserLanguage(primary)) || DEFAULT_LANGUAGE;
}

export function getBrowserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  if (navigator.languages?.length) return navigator.languages;
  return navigator.language ? [navigator.language] : [];
}

export function detectInitialLanguage(): Language {
  return resolveInitialLanguage(getSavedLanguage(), getBrowserLanguages());
}
