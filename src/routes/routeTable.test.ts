import { describe, expect, it } from 'vitest';
import {
  detailPathFor,
  getAlternatePath,
  getLanguageSwitchPath,
  parsePath,
  pathFor,
  type SlugTranslator,
} from './routeTable';

const ALL_PATHS = {
  fi: ['/fi', '/fi/tapahtumat', '/fi/palvelut', '/fi/yritys', '/fi/yhteydenotto', '/fi/tietosuoja'],
  en: ['/en', '/en/events', '/en/services', '/en/company', '/en/contact', '/en/privacy'],
};

// Fixture: one service whose slug differs per language, one event with no English version.
const fixtureTranslator: SlugTranslator = (collection, slug, from, to) => {
  if (collection === 'services') {
    const pairs = [{ fi: 'live-ja-lauteet', en: 'live-and-lauteet' }];
    return pairs.find((p) => p[from] === slug)?.[to] ?? null;
  }
  return null;
};

describe('pathFor', () => {
  it('builds every defined route', () => {
    const pages = ['home', 'events', 'services', 'company', 'contact', 'privacy'] as const;
    expect(pages.map((p) => pathFor('fi', p))).toEqual(ALL_PATHS.fi);
    expect(pages.map((p) => pathFor('en', p))).toEqual(ALL_PATHS.en);
  });

  it('builds detail routes', () => {
    expect(detailPathFor('fi', 'events', 'abc')).toBe('/fi/tapahtumat/abc');
    expect(detailPathFor('en', 'services', 'abc')).toBe('/en/services/abc');
  });
});

describe('parsePath', () => {
  it('recognises static pages, tolerating a trailing slash', () => {
    expect(parsePath('/fi/yritys')).toEqual({ language: 'fi', page: 'company' });
    expect(parsePath('/en/company/')).toEqual({ language: 'en', page: 'company' });
    expect(parsePath('/en')).toEqual({ language: 'en', page: 'home' });
  });

  it('recognises detail pages only under collections', () => {
    expect(parsePath('/fi/tapahtumat/x')).toEqual({
      language: 'fi',
      page: 'detail',
      collection: 'events',
      slug: 'x',
    });
    expect(parsePath('/fi/yritys/x')).toBeNull();
  });

  it('rejects unknown or mismatched paths', () => {
    expect(parsePath('/')).toBeNull();
    expect(parsePath('/de')).toBeNull();
    expect(parsePath('/fi/events')).toBeNull(); // English segment under Finnish
    expect(parsePath('/fi/tapahtumat/a/b')).toBeNull();
    expect(parsePath('/fi/tapahtumat/%E0%A4%A')).toBeNull(); // malformed encoding
  });
});

describe('getAlternatePath', () => {
  it('maps every static page to its equivalent', () => {
    ALL_PATHS.fi.forEach((fiPath, i) => {
      expect(getAlternatePath(fiPath, 'en', fixtureTranslator)).toBe(ALL_PATHS.en[i]);
      expect(getAlternatePath(ALL_PATHS.en[i]!, 'fi', fixtureTranslator)).toBe(fiPath);
    });
  });

  it('translates detail slugs when an equivalent item exists', () => {
    expect(getAlternatePath('/fi/palvelut/live-ja-lauteet', 'en', fixtureTranslator)).toBe(
      '/en/services/live-and-lauteet',
    );
  });

  it('returns null when there is no equivalent', () => {
    expect(getAlternatePath('/fi/tapahtumat/unknown', 'en', fixtureTranslator)).toBeNull();
    expect(getAlternatePath('/fi/does-not-exist', 'en', fixtureTranslator)).toBeNull();
  });

  it('is stable when switching to the current language', () => {
    expect(getAlternatePath('/fi/yritys', 'fi', fixtureTranslator)).toBe('/fi/yritys');
  });
});

describe('getLanguageSwitchPath', () => {
  it('falls back to the target home page without an equivalent', () => {
    expect(getLanguageSwitchPath('/fi/tapahtumat/unknown', 'en', fixtureTranslator)).toBe('/en');
    expect(getLanguageSwitchPath('/nowhere', 'fi', fixtureTranslator)).toBe('/fi');
  });
});
