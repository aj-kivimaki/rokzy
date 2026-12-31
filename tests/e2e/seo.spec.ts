import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * Prerendered output, metadata, status codes and hydration, against the production
 * build served with Netlify's file resolution and the 404 rules from netlify.toml
 * (scripts/serve-dist.mjs). The canonical origin in a local build is the local
 * fallback (http://localhost:4173), so URLs are compared by path.
 */

const origin = 'http://localhost:4173';

/** Collects console errors and uncaught page errors (including hydration errors). */
function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.describe('prerendered HTML', () => {
  test('pages contain their content and metadata before any JavaScript runs', async ({
    request,
  }) => {
    const response = await request.get('/fi/palvelut');
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain('<html lang="fi">');
    expect(html).toContain('<title>Palvelut | ROKZY EVENTS</title>');
    expect(html).toMatch(/<meta data-page-meta name="description" content="[^"]+" \/>/);
    expect(html).toContain(`<link data-page-meta rel="canonical" href="${origin}/fi/palvelut" />`);
    expect(html).toContain(`hreflang="en" href="${origin}/en/services"`);
    expect(html).toContain('property="og:title" content="Palvelut | ROKZY EVENTS"');
    expect(html).toMatch(/<h1[^>]*>Palvelut<\/h1>/);
    expect(html).toContain('Live &amp; Lauteet');
    expect(html).not.toContain('name="robots"');
  });

  test('English pages carry English metadata', async ({ request }) => {
    const html = await (await request.get('/en/events')).text();
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<title>Events | ROKZY EVENTS</title>');
    expect(html).toContain('property="og:locale" content="en_GB"');
    expect(html).toContain(`hreflang="fi" href="${origin}/fi/tapahtumat"`);
  });

  test('home pages carry language-specific social sharing metadata', async ({ request }) => {
    const slogan = 'ROKZY EVENTS – Tapahtumia, jotka tuntuu.';
    for (const [path, description, locale, alternate] of [
      [
        '/fi',
        'ROKZY EVENTS rakentuu ajatukselle luoda omaperäisiä ja merkityksellisiä tapahtumia – sellaisia, jotka tuovat ihmisiä yhteen ja herättävät tunteita.',
        'fi_FI',
        'en_GB',
      ],
      [
        '/en',
        'ROKZY EVENTS is built around the idea of creating original and meaningful events – events that bring people together and evoke emotions.',
        'en_GB',
        'fi_FI',
      ],
    ]) {
      const html = await (await request.get(path)).text();
      const image = `${origin}/logos/rokzy-events-og.jpg`;
      for (const tag of [
        `name="description" content="${description}"`,
        `property="og:type" content="website"`,
        `property="og:site_name" content="ROKZY EVENTS"`,
        `property="og:title" content="${slogan}"`,
        `property="og:description" content="${description}"`,
        `property="og:url" content="${origin}${path}"`,
        `property="og:locale" content="${locale}"`,
        `property="og:locale:alternate" content="${alternate}"`,
        `property="og:image" content="${image}"`,
        `name="twitter:card" content="summary_large_image"`,
        `name="twitter:title" content="${slogan}"`,
        `name="twitter:description" content="${description}"`,
        `name="twitter:image" content="${image}"`,
      ]) {
        expect(html.split(tag).length - 1, `${path}: ${tag}`).toBe(1);
      }
      expect(html.match(/property="og:title"/g), path).toHaveLength(1);
      expect(html.match(/name="twitter:title"/g), path).toHaveLength(1);
    }
    const image = await request.get('/logos/rokzy-events-og.jpg');
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/jpeg');
  });

  test('approved pages are indexable, with canonical and hreflang links', async ({ request }) => {
    for (const [path, fi, en] of [
      ['/en', '/fi', '/en'],
      ['/fi/yritys', '/fi/yritys', '/en/company'],
      ['/en/company', '/fi/yritys', '/en/company'],
      ['/fi/yhteydenotto', '/fi/yhteydenotto', '/en/contact'],
      ['/en/contact', '/fi/yhteydenotto', '/en/contact'],
      [
        '/fi/palvelut/live-ja-lauteet',
        '/fi/palvelut/live-ja-lauteet',
        '/en/services/live-and-lauteet',
      ],
      [
        '/en/services/live-and-lauteet',
        '/fi/palvelut/live-ja-lauteet',
        '/en/services/live-and-lauteet',
      ],
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      expect(html, path).toContain(
        `<link data-page-meta rel="canonical" href="${origin}${path}" />`,
      );
      expect(html, path).toContain(`hreflang="fi" href="${origin}${fi}"`);
      expect(html, path).toContain(`hreflang="en" href="${origin}${en}"`);
      expect(html, path).not.toContain('name="robots"');
    }
  });

  test('privacy pages are served with their notice but marked noindex, without canonical or hreflang', async ({
    request,
  }) => {
    for (const [path, heading] of [
      ['/fi/tietosuoja', 'Rekisterinpitäjä'],
      ['/en/privacy', 'Controller'],
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      expect(html, path).toContain('<meta data-page-meta name="robots" content="noindex" />');
      expect(html, path).not.toMatch(/rel="canonical"|hreflang=/);
      // The notice itself is prerendered, with no placeholder text left.
      expect(html, path).toContain(`>${heading}</h2>`);
      expect(html, path).toContain('ROKZY EVENTS OY');
      expect(html, path).not.toMatch(/placeholder|paikkamerkki/i);
    }
  });

  test('pages render without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/en/services/live-and-lauteet');
    await expect(page.getByRole('heading', { level: 1, name: 'Live & Lauteet' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Enquire and book' })).toHaveAttribute(
      'href',
      '/en/contact?subject=live-lauteet',
    );
    await page.goto('/fi/tapahtumat');
    await expect(page.getByRole('tab', { name: 'Tulevat' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await context.close();
  });

  test('the root shell keeps the Forms blueprint and has no prerendered content', () => {
    // Read from disk: the root edge function answers / with a 302, but Netlify still parses this
    // file for the Forms blueprint at deploy time.
    const html = readFileSync(resolve('dist/index.html'), 'utf8');
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('data-netlify="true"');
    expect(html).not.toContain('__staticRouterHydrationData');
  });
});

test.describe('HTTP status codes', () => {
  for (const path of [
    '/fi/ei-ole',
    '/en/nope/deeper',
    '/fi/palvelut/ei-ole',
    '/en/services/live-ja-lauteet',
    '/en/events/no-such-event',
    '/nope',
    '/assets/missing.js',
  ]) {
    test(`${path} returns 404`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(404);
      expect(await response.text()).toContain('name="robots" content="noindex"');
    });
  }

  test('the 404 response is localised', async ({ request }) => {
    expect(await (await request.get('/fi/ei-ole')).text()).toContain('Sivua ei löytynyt');
    expect(await (await request.get('/en/nope')).text()).toContain('Page not found');
  });

  test('existing pages return 200 and trailing slashes redirect to the canonical URL', async ({
    request,
  }) => {
    for (const path of ['/fi', '/en', '/fi/tapahtumat', '/en/services/live-and-lauteet']) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
    // `/` itself is a temporary redirect (see routing.spec.ts).
    expect((await request.get('/', { maxRedirects: 0 })).status()).toBe(302);
    const response = await request.get('/fi/tapahtumat/', { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toBe('/fi/tapahtumat');
  });

  test('the browser renders the branded 404 for an unknown slug', async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto('/en/events/no-such-event');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute(
      'href',
      '/en',
    );
    await expect(page).toHaveTitle('Page not found | ROKZY EVENTS');
    // The 404 response itself is reported as a failed resource load; nothing else.
    expect(errors.filter((error) => !error.includes('404'))).toEqual([]);
  });
});

test.describe('sitemap and robots', () => {
  test('sitemap lists only indexable pages, with alternates', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    const xml = await response.text();
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toEqual([
      `${origin}/fi`,
      `${origin}/fi/tapahtumat`,
      `${origin}/fi/palvelut`,
      `${origin}/fi/yritys`,
      `${origin}/fi/yhteydenotto`,
      `${origin}/fi/palvelut/live-ja-lauteet`,
      `${origin}/en`,
      `${origin}/en/events`,
      `${origin}/en/services`,
      `${origin}/en/company`,
      `${origin}/en/contact`,
      `${origin}/en/services/live-and-lauteet`,
    ]);
    expect(xml).toContain(
      `<xhtml:link rel="alternate" hreflang="en" href="${origin}/en/services" />`,
    );
  });

  test('robots.txt allows crawling and points to the sitemap', async ({ request }) => {
    const text = await (await request.get('/robots.txt')).text();
    expect(text).toContain('User-agent: *\nAllow: /');
    expect(text).toContain(`Sitemap: ${origin}/sitemap.xml`);
  });
});

test.describe('hydration', () => {
  for (const path of ['/fi', '/en/events', '/fi/palvelut/live-ja-lauteet', '/en/contact']) {
    test(`${path} hydrates without errors`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(errors).toEqual([]);
    });
  }

  test('?tab=past is applied after hydration', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/en/events?tab=past');
    await expect(page.getByRole('tab', { name: 'Past' })).toHaveAttribute('aria-selected', 'true');
    expect(errors).toEqual([]);
  });

  test('?subject= is applied after hydration', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/en/contact?subject=general');
    await expect(page.getByRole('combobox', { name: 'Subject' })).toHaveValue('general');
    expect(errors).toEqual([]);
  });

  test('client-side navigation updates title and metadata', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en/events');
    await page.getByTestId('desktop-footer').getByRole('link', { name: 'Company' }).click();
    await expect(page).toHaveURL('/en/company');
    await expect(page).toHaveTitle('Company | ROKZY EVENTS');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${origin}/en/company`,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="fi"]')).toHaveAttribute(
      'href',
      `${origin}/fi/yritys`,
    );
    // The privacy notice is not in the navigation; it is reached from the contact form note.
    await page.getByTestId('desktop-footer').getByRole('link', { name: 'Contact' }).click();
    await expect(page).toHaveTitle('Contact | ROKZY EVENTS');
    await page.getByRole('link', { name: 'Privacy Notice' }).click();
    await expect(page).toHaveURL('/en/privacy');
    await expect(page).toHaveTitle('Privacy | ROKZY EVENTS');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('link[rel="alternate"]')).toHaveCount(0);
    await page.getByTestId('desktop-footer').getByRole('link', { name: 'Services' }).click();
    await expect(page).toHaveTitle('Services | ROKZY EVENTS');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${origin}/en/services`,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });
});
