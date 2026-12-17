import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../i18n/languages';

export const LANGUAGE_STORAGE_KEY = 'rokzy.language';

/** Reads the visitor's manually chosen language. Storage can be unavailable (private mode, blocked). */
export function getSavedLanguage(): Language | null {
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveLanguage(language: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Preference simply isn't persisted; navigation still works.
  }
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
