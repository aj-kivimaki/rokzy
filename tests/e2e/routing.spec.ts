import { readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/** The build served by the Playwright web server (see playwright.config.ts). */
const DIST = path.resolve('dist');
/** dist/index.html: never served at / any more (Netlify 302s first), so read it from disk. */
const rootShell = () => readFileSync(path.join(DIST, 'index.html'), 'utf8');

const ROUTES = [
  ['/fi/tapahtumat', 'Tapahtumat'],
  ['/fi/palvelut', 'Palvelut'],
  ['/fi/yritys', 'Yritys'],
  ['/fi/yhteydenotto', 'Yhteydenotto'],
  ['/fi/tietosuoja', 'Tietosuoja'],
  ['/en/events', 'Events'],
  ['/en/services', 'Services'],
  ['/en/company', 'Company'],
  ['/en/contact', 'Contact'],
  ['/en/privacy', 'Privacy'],
] as const;

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

/**
 * `GET /` with exactly these headers and no redirect following, so a test controls whether
 * Accept-Language and Cookie are sent at all (browsers and Playwright's request context
 * always add Accept-Language).
 */
function getRoot(search: string, headers: Record<string, string>) {
  return new Promise<{ status: number; location: string | undefined }>((resolve, reject) => {
    const target = new URL(`/${search}`, test.info().project.use.baseURL);
    http
      .get(target, { headers }, (response) => {
        response.resume();
        resolve({ status: response.statusCode ?? 0, location: response.headers.location });
      })
      .on('error', reject);
  });
}

test.describe('root redirect (HTTP, mirrors the forced 302 rules in netlify.toml)', () => {
  const CASES: [string, Record<string, string>, string][] = [
    [
      'cookie nf_lang=fi beats an English browser',
      { cookie: 'nf_lang=fi', 'accept-language': 'en-GB,en' },
      '/fi',
    ],
    [
      'cookie nf_lang=en beats a Finnish browser',
      { cookie: 'a=1; nf_lang=en', 'accept-language': 'fi-FI' },
      '/en',
    ],
    ['an invalid cookie is ignored', { cookie: 'nf_lang=de', 'accept-language': 'en-GB' }, '/en'],
    ['browser language en-GB', { 'accept-language': 'en-GB,en;q=0.9' }, '/en'],
    ['browser language en', { 'accept-language': 'en' }, '/en'],
    [
      'browser language sv-SE,en (only the first entry counts)',
      { 'accept-language': 'sv-SE,en' },
      '/fi',
    ],
    ['browser language fi-FI', { 'accept-language': 'fi-FI,fi;q=0.9,en;q=0.8' }, '/fi'],
    ['no cookie and no Accept-Language', {}, '/fi'],
  ];
  for (const [name, headers, location] of CASES) {
    test(`${name} → 302 ${location}`, async () => {
      expect(await getRoot('', headers)).toEqual({ status: 302, location });
    });
  }

  test('keeps the query string', async () => {
    expect(await getRoot('?utm_source=x&a=1', { 'accept-language': 'en-GB' })).toEqual({
      status: 302,
      location: '/en?utm_source=x&a=1',
    });
    expect(await getRoot('?utm_source=x', {})).toEqual({
      status: 302,
      location: '/fi?utm_source=x',
    });
  });

  test('does not redirect /fi, /en or other existing routes', async ({ request }) => {
    for (const path of ['/fi', '/en', '/fi/yhteydenotto', '/en/contact', '/sitemap.xml']) {
      const response = await request.get(path, {
        maxRedirects: 0,
        headers: { cookie: 'nf_lang=en', 'accept-language': 'en-GB' },
      });
      expect(response.status(), path).toBe(200);
      expect(response.headers().location, path).toBeUndefined();
    }
  });
});

test.describe('root redirect (browser)', () => {
  test.describe('Finnish browser', () => {
    test.use({ locale: 'fi-FI' });
    test('redirects to /fi', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/fi$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'fi');
    });

    test('the nf_lang cookie wins over the browser language', async ({ page, context }) => {
      await context.addCookies([
        { name: 'nf_lang', value: 'en', url: test.info().project.use.baseURL! },
      ]);
      await page.goto('/');
      await expect(page).toHaveURL(/\/en$/);
    });

    test('a localStorage-only preference: first visit follows the browser, then the cookie', async ({
      page,
      context,
    }) => {
      // A returning visitor from before the cookie existed: saved "en", no nf_lang.
      await page.addInitScript(() => window.localStorage.setItem('rokzy.language', 'en'));
      const nfLang = async () =>
        (await context.cookies()).find((cookie) => cookie.name === 'nf_lang')?.value;

      // Known limitation: Netlify redirects / before any JavaScript runs and cannot read
      // localStorage, so the first visit follows Accept-Language (fi-FI → /fi). The page
      // is not switched afterwards: the URL stays the source of truth.
      await page.goto('/');
      await expect(page).toHaveURL(/\/fi$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'fi');

      // The landing page copies the saved choice into the cookie...
      await expect.poll(nfLang).toBe('en');
      await expect(page).toHaveURL(/\/fi$/);

      // ...so every later visit to / honours it on the server.
      await page.goto('/');
      await expect(page).toHaveURL(/\/en$/);
    });
  });

  test.describe('English browser', () => {
    test.use({ locale: 'en-GB' });
    test('redirects to /en and keeps the query string', async ({ page }) => {
      await page.goto('/?utm_source=newsletter');
      await expect(page).toHaveURL(/\/en\?utm_source=newsletter$/);
    });

    test('any page migrates a localStorage-only preference, not just the home page', async ({
      page,
      context,
    }) => {
      await page.addInitScript(() => window.localStorage.setItem('rokzy.language', 'fi'));
      await page.goto('/en/company');
      await expect
        .poll(async () => (await context.cookies()).find((c) => c.name === 'nf_lang')?.value)
        .toBe('fi');
      await expect(page).toHaveURL(/\/en\/company$/);
      await page.goto('/');
      await expect(page).toHaveURL(/\/fi$/);
    });

    test('the nf_lang cookie fi wins over the browser language', async ({ page, context }) => {
      await context.addCookies([
        { name: 'nf_lang', value: 'fi', url: test.info().project.use.baseURL! },
      ]);
      await page.goto('/');
      await expect(page).toHaveURL(/\/fi$/);
    });
  });

  test.describe('other browser language', () => {
    test.use({ locale: 'sv-SE' });
    test('falls back to /fi', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/fi$/);
    });
  });
});

test.describe('JavaScript disabled', () => {
  test.use({ javaScriptEnabled: false, locale: 'en-GB' });

  test('/ redirects on the server and the page is readable', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/en$/);
    await expect(h1(page)).toBeVisible();
  });

  test('links between prerendered pages work', async ({ page }) => {
    // From the services list: its cards are plain links on every viewport (the mobile
    // menu, by contrast, needs JavaScript to open).
    await page.goto('/fi/palvelut');
    const link = page.locator('main a[href^="/fi/palvelut/"]:visible').first();
    const href = (await link.getAttribute('href'))!;
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href.split('?')[0]}(\\?.*)?$`));
    await expect(h1(page)).toBeVisible();
  });

  test('the root shell <noscript> falls back to /fi if the shell is ever served', async ({
    page,
  }) => {
    // Serve the built shell at / directly, as if the Netlify redirect had not run.
    await page.route(
      (url) => url.pathname === '/',
      (route) => route.fulfill({ contentType: 'text/html', body: rootShell() }),
    );
    await page.goto('/');
    await expect(page).toHaveURL(/\/fi$/);
    await expect(h1(page)).toBeVisible();
  });
});

test('only the root shell carries the <noscript> redirect', () => {
  expect(rootShell()).toContain(
    '<noscript><meta http-equiv="refresh" content="0; url=/fi"></noscript>',
  );
  expect(rootShell()).toContain('<a href="/en" hreflang="en" lang="en">In English</a>');
  for (const file of ['fi.html', 'en.html', 'fi/yhteydenotto.html', '404.html', 'en/404.html']) {
    expect(readFileSync(path.join(DIST, file), 'utf8'), file).not.toContain('http-equiv="refresh"');
  }
});

test.describe('direct navigation and refresh', () => {
  for (const [path, heading] of ROUTES) {
    test(`${path} loads directly and survives reload`, async ({ page }) => {
      await page.goto(path);
      await expect(h1(page)).toHaveText(heading);
      await page.reload();
      await expect(h1(page)).toHaveText(heading);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    });
  }
});

test.describe('404', () => {
  test('unknown Finnish route links back to /fi', async ({ page }) => {
    await page.goto('/fi/ei-ole-olemassa');
    await expect(h1(page)).toHaveText('Sivua ei löytynyt');
    await page.getByRole('link', { name: 'Siirry etusivulle' }).click();
    await expect(page).toHaveURL(/\/fi$/);
  });

  test('unknown English detail slug links back to /en', async ({ page }) => {
    await page.goto('/en/services/not-a-service');
    await expect(h1(page)).toHaveText('Page not found');
    await page.getByRole('link', { name: 'Go to the home page' }).click();
    await expect(page).toHaveURL(/\/en$/);
  });
});

test.describe('desktop navigation', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  test('shows the footer and hides the mobile bar', async ({ page }) => {
    await page.goto('/fi');
    await expect(page.getByTestId('desktop-footer')).toBeVisible();
    await expect(page.getByTestId('mobile-bottom-bar')).toBeHidden();
  });

  test('navigates and switches language on the same page', async ({ page }) => {
    await page.goto('/fi');
    const footer = page.getByTestId('desktop-footer');
    await footer.getByRole('link', { name: 'Palvelut' }).click();
    await expect(page).toHaveURL(/\/fi\/palvelut$/);

    await footer.getByRole('link', { name: 'EN – English' }).click();
    await expect(page).toHaveURL(/\/en\/services$/);
    await expect(h1(page)).toHaveText('Services');
    expect(await page.evaluate(() => localStorage.getItem('rokzy.language'))).toBe('en');
  });
});

test.describe('desktop footer at tablet widths', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop only');

  // Finnish labels make the footer navigation wrap onto two rows in this range.
  const WIDTHS = [768, 834, 890];
  const PAGES = [
    ['/fi/yritys', ['Tapahtumat', 'Palvelut', 'Yritys', 'Yhteydenotto', 'Tietosuoja']],
    ['/en/company', ['Events', 'Services', 'Company', 'Contact', 'Privacy']],
  ] as const;

  for (const [path, links] of PAGES) {
    for (const width of WIDTHS) {
      test(`${path} at ${width}px: content clears the footer, navigation usable`, async ({
        page,
      }) => {
        // A short viewport so the page scrolls and its content reaches the footer.
        await page.setViewportSize({ width, height: 500 });
        await page.goto(path);
        const footer = page.getByTestId('desktop-footer');
        await expect(footer).toBeVisible();

        // Scrolled to the end, the lowest painted element in <main> (including the page
        // wrapper, which fills the space content may use) must end above the footer.
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await expect
          .poll(() =>
            page.evaluate(() => {
              const footerTop = document
                .querySelector('[data-testid="desktop-footer"]')!
                .getBoundingClientRect().top;
              let contentBottom = 0;
              for (const element of document.querySelectorAll('main *')) {
                const rect = element.getBoundingClientRect();
                if (rect.height > 0) contentBottom = Math.max(contentBottom, rect.bottom);
              }
              return contentBottom - footerTop;
            }),
          )
          .toBeLessThanOrEqual(0);

        const nav = footer.getByRole('navigation');
        for (const name of links) {
          const box = (await nav.getByRole('link', { name, exact: true }).boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
        }
        await nav.getByRole('link', { name: links[3], exact: true }).click();
        await expect(h1(page)).toHaveText(links[3]);
      });
    }
  }
});

test.describe('mobile navigation', () => {
  test.skip(({ isMobile }) => !isMobile, 'mobile only');

  test('shows the bottom bar and hides the desktop footer', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByTestId('mobile-bottom-bar')).toBeVisible();
    await expect(page.getByTestId('desktop-footer')).toBeHidden();
  });

  test('menu opens above the bar, navigates and closes', async ({ page }) => {
    await page.goto('/en');
    const bar = page.getByTestId('mobile-bottom-bar');
    const button = bar.getByRole('button', { name: /menu/i });
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');

    const nav = bar.getByRole('navigation', { name: 'Main navigation' });
    const navBox = await nav.boundingBox();
    const barTop = (await button.boundingBox())!.y;
    expect(navBox!.y + navBox!.height).toBeLessThanOrEqual(barTop);

    await nav.getByRole('link', { name: 'Company' }).click();
    await expect(page).toHaveURL(/\/en\/company$/);
    await expect(nav).toBeHidden();
  });

  test('switches language from the menu', async ({ page }) => {
    await page.goto('/en/contact');
    const bar = page.getByTestId('mobile-bottom-bar');
    await bar.getByRole('button', { name: 'Open menu' }).click();
    await bar.getByRole('link', { name: 'FI – Suomi' }).click();
    await expect(page).toHaveURL(/\/fi\/yhteydenotto$/);
    await expect(h1(page)).toHaveText('Yhteydenotto');
  });

  test('page content is not covered by the bottom bar', async ({ page }) => {
    await page.goto('/en/company');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const content = (await page.locator('main [class*="notice"]').boundingBox())!;
    const bar = (await page.getByTestId('mobile-bottom-bar').boundingBox())!;
    expect(content.y + content.height).toBeLessThanOrEqual(bar.y);
  });
});
