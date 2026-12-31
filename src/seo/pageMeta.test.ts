import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../features/events/data/events';
import type { ServiceItem } from '../features/services/data/services';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import { pathFor, type PageKey } from '../routes/routeTable';
import { fixtureEvents, fixtureServices } from '../test/fixtures/content';
import { getPageMeta, getRootMeta } from './pageMeta';
import { PAGE_METADATA } from './pageMetadata';

const data = vi.hoisted(() => ({ events: [] as EventItem[], services: [] as ServiceItem[] }));
vi.mock('../features/events/data/events', () => ({
  get events() {
    return data.events;
  },
}));
vi.mock('../features/services/data/services', () => ({
  get services() {
    return data.services;
  },
}));

const SITE = 'https://example.test';
const meta = (path: string) => getPageMeta(path, 'fi', SITE);

/** A service that is ready in Finnish but still a placeholder in English. */
const halfReady: ServiceItem = {
  id: 'half',
  order: 9,
  image: { src: '/images/services/half.webp', alt: { fi: 'Puolikas', en: 'Half' } },
  content: {
    fi: { slug: 'puoli', name: 'Puoli', summary: 'Valmis kuvaus.' },
    en: { slug: 'half', name: 'Half', summary: 'Pending.', contentStatus: 'placeholder' },
  },
};

beforeEach(() => {
  data.events = fixtureEvents;
  data.services = [...fixtureServices, halfReady];
});

describe('static pages', () => {
  it('uses language-specific titles and descriptions from the central metadata', () => {
    const fi = meta('/fi/tapahtumat');
    const en = meta('/en/events');
    expect(fi).toMatchObject({
      kind: 'page',
      language: 'fi',
      title: 'Tapahtumat | ROKZY EVENTS',
      description: PAGE_METADATA.events.fi.description,
    });
    expect(en).toMatchObject({
      language: 'en',
      title: 'Events | ROKZY EVENTS',
      description: PAGE_METADATA.events.en.description,
    });
    expect(fi.og).toMatchObject({ title: fi.title, locale: 'fi_FI', url: fi.canonical });
    expect(en.og.locale).toBe('en_GB');
    expect(meta('/fi').title).toBe('ROKZY EVENTS');
  });

  it('shares the home pages with the brand slogan and their meta description', () => {
    const fi = meta('/fi');
    const en = meta('/en');
    expect(fi.og).toMatchObject({
      title: 'ROKZY EVENTS – Tapahtumia, jotka tuntuu.',
      description:
        'ROKZY EVENTS rakentuu ajatukselle luoda omaperäisiä ja merkityksellisiä tapahtumia – sellaisia, jotka tuovat ihmisiä yhteen ja herättävät tunteita.',
      url: `${SITE}/fi`,
      locale: 'fi_FI',
      localeAlternates: ['en_GB'],
    });
    expect(en.og).toMatchObject({
      // The slogan is Finnish in both language versions, per the client.
      title: 'ROKZY EVENTS – Tapahtumia, jotka tuntuu.',
      description:
        'ROKZY EVENTS is built around the idea of creating original and meaningful events – events that bring people together and evoke emotions.',
      url: `${SITE}/en`,
      locale: 'en_GB',
      localeAlternates: ['fi_FI'],
    });
    // The same text is the meta description, og:description and twitter:description.
    expect(fi).toMatchObject({ title: 'ROKZY EVENTS', description: fi.og.description });
    expect(en).toMatchObject({ title: 'ROKZY EVENTS', description: en.og.description });
    expect(getRootMeta(SITE).og).toMatchObject({ ...fi.og, url: undefined });
  });

  it('lists og:locale:alternate only for indexable other-language versions', () => {
    expect(meta('/en/services').og.localeAlternates).toEqual(['fi_FI']);
    expect(meta('/fi/tietosuoja').og.localeAlternates).toEqual([]);
    expect(meta('/en/nope').og.localeAlternates).toEqual([]);
  });

  it('gives ready pages a self-referencing canonical and a two-way hreflang pair', () => {
    const page = meta('/en/services');
    expect(page.indexable).toBe(true);
    expect(page.canonical).toBe(`${SITE}/en/services`);
    expect(page.alternates).toEqual([
      { hrefLang: 'fi', href: `${SITE}/fi/palvelut` },
      { hrefLang: 'en', href: `${SITE}/en/services` },
    ]);
  });

  it('normalises trailing slashes in the canonical URL', () => {
    expect(meta('/fi/tapahtumat/').canonical).toBe(`${SITE}/fi/tapahtumat`);
  });

  it.each(['/fi/tietosuoja', '/en/privacy'])(
    'keeps the privacy notice %s noindex without canonical or hreflang',
    (path) => {
      const page = meta(path);
      expect(page.indexable).toBe(false);
      expect(page.canonical).toBeUndefined();
      expect(page.alternates).toEqual([]);
      expect(page.og.url).toBeUndefined();
    },
  );

  it('makes the contact pages indexable, with canonical and hreflang', () => {
    const page = meta('/fi/yhteydenotto');
    expect(page.indexable).toBe(true);
    expect(page.canonical).toBe(`${SITE}/fi/yhteydenotto`);
    expect(page.alternates).toEqual([
      { hrefLang: 'fi', href: `${SITE}/fi/yhteydenotto` },
      { hrefLang: 'en', href: `${SITE}/en/contact` },
    ]);
    expect(meta('/en/contact').canonical).toBe(`${SITE}/en/contact`);
  });

  it('derives indexability from contentStatus only', () => {
    for (const page of Object.keys(PAGE_METADATA) as PageKey[]) {
      for (const language of SUPPORTED_LANGUAGES) {
        const { contentStatus } = PAGE_METADATA[page][language];
        expect(meta(pathFor(language, page)).indexable, `${page} ${language}`).toBe(
          contentStatus === 'ready',
        );
      }
    }
  });

  it.each([
    ['/en', `${SITE}/en`],
    ['/fi/yritys', `${SITE}/fi/yritys`],
    ['/en/company', `${SITE}/en/company`],
  ])('makes the approved page %s indexable with a canonical URL', (path, canonical) => {
    expect(meta(path)).toMatchObject({ indexable: true, canonical });
  });

  it('pairs the company pages with hreflang', () => {
    expect(meta('/en/company').alternates).toEqual([
      { hrefLang: 'fi', href: `${SITE}/fi/yritys` },
      { hrefLang: 'en', href: `${SITE}/en/company` },
    ]);
  });

  it('omits hreflang when the other language version is not indexable', () => {
    const original = PAGE_METADATA.home.en.contentStatus;
    PAGE_METADATA.home.en.contentStatus = 'placeholder';
    try {
      expect(meta('/fi').indexable).toBe(true);
      expect(meta('/fi').alternates).toEqual([]);
    } finally {
      PAGE_METADATA.home.en.contentStatus = original;
    }
  });

  it('adds x-default for the home pages now that both languages are indexable', () => {
    expect(meta('/en').alternates).toEqual([
      { hrefLang: 'fi', href: `${SITE}/fi` },
      { hrefLang: 'en', href: `${SITE}/en` },
      { hrefLang: 'x-default', href: `${SITE}/` },
    ]);
    expect(getRootMeta(SITE).alternates).toHaveLength(3);
    expect(meta('/en/events').alternates.map((a) => a.hrefLang)).toEqual(['fi', 'en']);
  });
});

describe('detail pages', () => {
  it('use their own name, summary and image', () => {
    const page = meta('/en/events/soon-en');
    expect(page).toMatchObject({
      kind: 'detail',
      title: 'soon EN | ROKZY EVENTS',
      description: 'soon summary en',
      canonical: `${SITE}/en/events/soon-en`,
    });
    expect(page.og.image).toEqual({
      url: `${SITE}/images/test/soon.webp`,
      alt: 'soon (image)',
    });
    expect(page.alternates).toEqual([
      { hrefLang: 'fi', href: `${SITE}/fi/tapahtumat/soon-fi` },
      { hrefLang: 'en', href: `${SITE}/en/events/soon-en` },
    ]);
  });

  it('have no hreflang to a language the item is not translated into', () => {
    const page = meta('/fi/tapahtumat/old-fi-only-fi');
    expect(page.indexable).toBe(true);
    expect(page.alternates).toEqual([]);
  });

  it('append the tagline to the name in the title, not in the description', () => {
    data.services = [
      {
        id: 'tagged',
        order: 1,
        content: {
          fi: { slug: 'merkitty', name: 'Nimi', tagline: 'Alaotsikko', summary: 'Kuvaus.' },
          en: { slug: 'tagged', name: 'Name', tagline: 'Subtitle', summary: 'Summary.' },
        },
      },
    ];
    expect(meta('/en/services/tagged')).toMatchObject({
      title: 'Name – Subtitle | ROKZY EVENTS',
      description: 'Summary.',
      indexable: true,
    });
    expect(meta('/en/services/tagged').og.title).toBe('Name – Subtitle | ROKZY EVENTS');
    expect(meta('/fi/palvelut/merkitty').title).toBe('Nimi – Alaotsikko | ROKZY EVENTS');
  });

  it('are indexable without an image', () => {
    data.services = [
      {
        id: 'no-image',
        order: 1,
        content: {
          fi: { slug: 'ei-kuvaa', name: 'Ei kuvaa', summary: 'Kuvaus.' },
          en: { slug: 'no-image', name: 'No image', summary: 'Summary.' },
        },
      },
    ];
    expect(meta('/en/services/no-image')).toMatchObject({
      indexable: true,
      canonical: `${SITE}/en/services/no-image`,
    });
  });

  it('respect per-language contentStatus', () => {
    expect(meta('/fi/palvelut/puoli')).toMatchObject({ indexable: true, alternates: [] });
    expect(meta('/en/services/half')).toMatchObject({ indexable: false, alternates: [] });
  });

  it('treat drafts and unknown slugs as 404', () => {
    for (const path of ['/fi/tapahtumat/draft-fi', '/en/events/nope', '/en/services/puoli']) {
      expect(meta(path)).toMatchObject({ kind: 'notFound', indexable: false, alternates: [] });
    }
  });
});

describe('Open Graph image', () => {
  const logo = (alt: string) => ({
    url: `${SITE}/logos/rokzy-events-og.jpg`,
    alt,
    width: 1200,
    height: 630,
    type: 'image/jpeg',
  });

  it('uses the logo emblem, with localised alt text, for pages without their own image', () => {
    expect(meta('/fi/palvelut').og.image).toEqual(logo('ROKZY EVENTS -logo'));
    expect(meta('/en/events').og.image).toEqual(logo('ROKZY EVENTS logo'));
    expect(meta('/en').og.image).toEqual(logo('ROKZY EVENTS logo'));
    expect(meta('/en/nope').og.image).toEqual(logo('ROKZY EVENTS logo'));
    expect(getRootMeta(SITE).og.image).toEqual(logo('ROKZY EVENTS -logo'));
  });

  it('uses the logo for detail pages without an image', () => {
    const imageless: ServiceItem = {
      id: 'plain',
      order: 10,
      content: { fi: { slug: 'pelkka', name: 'Pelkkä', summary: 'Kuvaton.' } },
    };
    data.services = [...data.services, imageless];
    expect(meta('/fi/palvelut/pelkka').og.image).toEqual(logo('ROKZY EVENTS -logo'));
  });

  it('is an absolute URL on the configured site', () => {
    expect(getPageMeta('/fi', 'fi', 'https://rokzy.example').og.image?.url).toBe(
      'https://rokzy.example/logos/rokzy-events-og.jpg',
    );
  });
});

describe('404 metadata', () => {
  it('uses the path language, or the fallback outside /fi and /en', () => {
    expect(meta('/en/nope/deeper')).toMatchObject({
      kind: 'notFound',
      language: 'en',
      title: 'Page not found | ROKZY EVENTS',
      indexable: false,
    });
    expect(getPageMeta('/nope', 'en', SITE).language).toBe('en');
    expect(getPageMeta('/nope', 'fi', SITE).title).toBe('Sivua ei löytynyt | ROKZY EVENTS');
  });
});

describe('central metadata copy', () => {
  it('has no placeholder text; only the home page copy is approved', () => {
    for (const [page, languages] of Object.entries(PAGE_METADATA)) {
      for (const entry of Object.values(languages)) {
        expect(`${entry.title} ${entry.description}`).not.toMatch(
          /placeholder|paikkamerkki|\[|TODO/i,
        );
        expect(entry.description.length).toBeGreaterThan(20);
        expect(entry.description.length).toBeLessThanOrEqual(160);
        expect(entry.copyStatus).toBe(page === 'home' ? 'approved' : 'pending-approval');
      }
    }
  });
});
