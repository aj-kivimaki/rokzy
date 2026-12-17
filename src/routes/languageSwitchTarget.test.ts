import { describe, expect, it } from 'vitest';
import { getLanguageSwitchTarget } from './languageSwitchTarget';
import type { SlugTranslator } from './routeTable';

const translate: SlugTranslator = (_collection, slug, _from, to) =>
  slug === 'live-ja-lauteet' && to === 'en' ? 'live-and-lauteet' : null;

describe('getLanguageSwitchTarget', () => {
  it('keeps a valid contact subject', () => {
    expect(
      getLanguageSwitchTarget('/fi/yhteydenotto', '?subject=live-lauteet', 'en', translate),
    ).toBe('/en/contact?subject=live-lauteet');
    expect(getLanguageSwitchTarget('/en/contact', '?subject=general', 'fi', translate)).toBe(
      '/fi/yhteydenotto?subject=general',
    );
  });

  it('drops an invalid contact subject', () => {
    expect(getLanguageSwitchTarget('/fi/yhteydenotto', '?subject=<script>', 'en', translate)).toBe(
      '/en/contact',
    );
    expect(getLanguageSwitchTarget('/fi/yhteydenotto', '?subject=', 'en', translate)).toBe(
      '/en/contact',
    );
  });

  it('drops other contact page parameters', () => {
    expect(
      getLanguageSwitchTarget('/fi/yhteydenotto', '?utm=x&subject=general', 'en', translate),
    ).toBe('/en/contact?subject=general');
  });

  it('leaves other pages unchanged, including the events tab', () => {
    expect(getLanguageSwitchTarget('/fi/tapahtumat', '?tab=past', 'en', translate)).toBe(
      '/en/events',
    );
    expect(getLanguageSwitchTarget('/fi/palvelut', '?subject=general', 'en', translate)).toBe(
      '/en/services',
    );
  });

  it('keeps detail-page translation', () => {
    expect(getLanguageSwitchTarget('/fi/palvelut/live-ja-lauteet', '', 'en', translate)).toBe(
      '/en/services/live-and-lauteet',
    );
    expect(getLanguageSwitchTarget('/fi/palvelut/unknown', '', 'en', translate)).toBe('/en');
  });
});
