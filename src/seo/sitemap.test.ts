import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../features/events/data/events';
import type { ServiceItem } from '../features/services/data/services';
import { fixtureEvents, fixtureServices } from '../test/fixtures/content';
import { listPagePaths, NOT_FOUND_RENDER_PATHS, outputFileFor } from './routeInventory';
import { buildRobotsTxt, buildSitemap } from './sitemap';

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
const placeholderService: ServiceItem = {
  id: 'pending',
  order: 10,
  content: {
    fi: { slug: 'tulossa', name: 'Tulossa', summary: 'x', contentStatus: 'placeholder' },
    en: { slug: 'pending', name: 'Pending', summary: 'x', contentStatus: 'placeholder' },
  },
};

beforeEach(() => {
  data.events = fixtureEvents;
  data.services = [...fixtureServices, placeholderService];
});

const locs = (xml: string) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1] ?? '');

describe('listPagePaths', () => {
  it('lists static pages and every visible, translated detail page once', () => {
    const paths = listPagePaths();
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/fi',
        '/en',
        '/fi/tapahtumat',
        '/en/privacy',
        '/fi/tapahtumat/soon-fi',
        '/en/events/soon-en',
        '/fi/tapahtumat/old-fi-only-fi',
        '/fi/palvelut/alpha-fi',
        '/en/services/pending',
      ]),
    );
    expect(paths.some((path) => path.includes('draft'))).toBe(false);
    expect(paths).not.toContain('/en/events/old-fi-only-en');
  });

  it('maps paths to Netlify Pretty URL files', () => {
    expect(outputFileFor('/')).toBe('index.html');
    expect(outputFileFor('/fi')).toBe('fi.html');
    expect(outputFileFor('/fi/tapahtumat')).toBe('fi/tapahtumat.html');
    expect(outputFileFor('/en/services/live-and-lauteet')).toBe(
      'en/services/live-and-lauteet.html',
    );
  });

  it('renders 404 pages from paths that match no page', () => {
    for (const path of Object.values(NOT_FOUND_RENDER_PATHS)) {
      expect(listPagePaths()).not.toContain(path);
    }
  });
});

describe('buildSitemap', () => {
  it('lists only indexable pages, each once, at absolute canonical URLs', () => {
    const xml = buildSitemap([...listPagePaths(), '/fi/tapahtumat', '/fi/nope'], SITE);
    const urls = locs(xml);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every((url) => url.startsWith(`${SITE}/`))).toBe(true);
    expect(urls).toEqual(
      expect.arrayContaining([
        `${SITE}/fi`,
        `${SITE}/fi/tapahtumat`,
        `${SITE}/en/events`,
        `${SITE}/fi/tapahtumat/soon-fi`,
        `${SITE}/fi/palvelut/alpha-fi`,
        `${SITE}/en`,
        `${SITE}/fi/yritys`,
        `${SITE}/en/company`,
        `${SITE}/fi/yhteydenotto`,
        `${SITE}/en/contact`,
      ]),
    );
    // Noindex pages (privacy), placeholders, drafts, untranslated items and 404s are excluded.
    for (const excluded of [
      '/fi/tietosuoja',
      '/en/privacy',
      '/fi/palvelut/tulossa',
      '/en/services/pending',
      '/fi/tapahtumat/draft-fi',
      '/en/events/old-fi-only-en',
      '/fi/nope',
    ]) {
      expect(urls).not.toContain(`${SITE}${excluded}`);
    }
  });

  it('includes alternates only for pages that exist in both languages', () => {
    const xml = buildSitemap(listPagePaths(), SITE);
    expect(xml).toContain(
      `<xhtml:link rel="alternate" hreflang="en" href="${SITE}/en/events/soon-en" />`,
    );
    const fiOnly = xml.split('<url>').find((entry) => entry.includes('old-fi-only-fi'))!;
    expect(fiOnly).not.toContain('xhtml:link');
    expect(xml).not.toContain('old-fi-only-en');
  });

  it('is well-formed sitemap XML', () => {
    const xml = buildSitemap(listPagePaths(), SITE);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(doc.documentElement.getAttribute('xmlns')).toBe(
      'http://www.sitemaps.org/schemas/sitemap/0.9',
    );
  });
});

describe('buildRobotsTxt', () => {
  it('allows crawling and points to the absolute sitemap URL', () => {
    expect(buildRobotsTxt(SITE)).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  });
});
