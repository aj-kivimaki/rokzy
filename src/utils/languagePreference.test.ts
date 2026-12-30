import { describe, expect, it, vi } from 'vitest';
import {
  LANGUAGE_COOKIE_NAME,
  LANGUAGE_STORAGE_KEY,
  getSavedLanguage,
  matchBrowserLanguage,
  migrateSavedLanguageToCookie,
  parseLanguageCookie,
  resolveInitialLanguage,
  saveLanguage,
  serializeLanguageCookie,
} from './languagePreference';

const setCookie = (value: string) => {
  document.cookie = `${LANGUAGE_COOKIE_NAME}=${value}; Path=/`;
};

describe('resolveInitialLanguage', () => {
  it('prefers the saved language over the browser language', () => {
    expect(resolveInitialLanguage('en', ['fi-FI'])).toBe('en');
    expect(resolveInitialLanguage('fi', ['en-US'])).toBe('fi');
  });

  it('uses a Finnish browser language', () => {
    expect(resolveInitialLanguage(null, ['fi-FI', 'en'])).toBe('fi');
    expect(resolveInitialLanguage(null, ['fi'])).toBe('fi');
  });

  it('uses an English browser language', () => {
    expect(resolveInitialLanguage(null, ['en-GB'])).toBe('en');
    expect(resolveInitialLanguage(null, ['EN-us'])).toBe('en');
  });

  it('falls back to Finnish for other primary languages', () => {
    expect(resolveInitialLanguage(null, ['sv-SE', 'en'])).toBe('fi');
    expect(resolveInitialLanguage(null, ['de'])).toBe('fi');
  });

  it('falls back to Finnish when no browser language is available', () => {
    expect(resolveInitialLanguage(null, [])).toBe('fi');
  });
});

describe('matchBrowserLanguage', () => {
  it('matches only the primary subtag', () => {
    expect(matchBrowserLanguage('fi-FI')).toBe('fi');
    expect(matchBrowserLanguage('en')).toBe('en');
    expect(matchBrowserLanguage('eng')).toBeNull();
    expect(matchBrowserLanguage('')).toBeNull();
  });
});

describe('saved language preference', () => {
  it('round-trips a supported language', () => {
    saveLanguage('en');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(getSavedLanguage()).toBe('en');
  });

  it('ignores unsupported stored values', () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'de');
    expect(getSavedLanguage()).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(getSavedLanguage()).toBeNull();
    expect(() => saveLanguage('fi')).not.toThrow();
    get.mockRestore();
    set.mockRestore();
  });
});

describe('nf_lang cookie', () => {
  it('parses only a supported nf_lang value', () => {
    expect(parseLanguageCookie('nf_lang=fi')).toBe('fi');
    expect(parseLanguageCookie('a=1; nf_lang=en; b=2')).toBe('en');
    expect(parseLanguageCookie('nf_lang=de')).toBeNull();
    expect(parseLanguageCookie('nf_lang=EN')).toBeNull();
    expect(parseLanguageCookie('x_nf_lang=en')).toBeNull();
    expect(parseLanguageCookie('')).toBeNull();
    expect(parseLanguageCookie(undefined)).toBeNull();
  });

  it('serialises the cookie with Path=/, SameSite=Lax and Secure only on HTTPS', () => {
    expect(serializeLanguageCookie('en', true)).toBe(
      'nf_lang=en; Path=/; Max-Age=31536000; SameSite=Lax; Secure',
    );
    expect(serializeLanguageCookie('fi', false)).toBe(
      'nf_lang=fi; Path=/; Max-Age=31536000; SameSite=Lax',
    );
  });

  it.each(['fi', 'en'] as const)(
    'saveLanguage(%s) writes both cookie and localStorage',
    (language) => {
      saveLanguage(language);
      expect(parseLanguageCookie(document.cookie)).toBe(language);
      expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe(language);
    },
  );

  it('sets no cookie other than nf_lang', () => {
    saveLanguage('en');
    expect(document.cookie).toBe('nf_lang=en');
  });

  it('reads the cookie before localStorage', () => {
    setCookie('fi');
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    expect(getSavedLanguage()).toBe('fi');
  });

  it('falls back to localStorage when the cookie is missing or invalid', () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    expect(getSavedLanguage()).toBe('en');
    setCookie('de');
    expect(getSavedLanguage()).toBe('en');
  });

  it('migrates a localStorage-only choice into the cookie', () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    migrateSavedLanguageToCookie();
    expect(parseLanguageCookie(document.cookie)).toBe('en');
  });

  it('migration never overwrites the cookie or creates one without a choice', () => {
    migrateSavedLanguageToCookie();
    expect(document.cookie).toBe('');
    setCookie('fi');
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    migrateSavedLanguageToCookie();
    expect(parseLanguageCookie(document.cookie)).toBe('fi');
  });
});
