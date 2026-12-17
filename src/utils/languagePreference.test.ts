import { describe, expect, it, vi } from 'vitest';
import {
  LANGUAGE_STORAGE_KEY,
  getSavedLanguage,
  matchBrowserLanguage,
  resolveInitialLanguage,
  saveLanguage,
} from './languagePreference';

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
