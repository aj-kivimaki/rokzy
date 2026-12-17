import { expect, test } from '@playwright/test';

/**
 * Logo, favicon and Open Graph image in the production build (see docs/Brand_Assets.md).
 * Runs in both the desktop and the mobile project.
 */

const origin = 'http://localhost:4173';

test.describe('icons and Open Graph image', () => {
  test('are served with the right content types', async ({ request }) => {
    for (const [path, type] of [
      ['/favicon.ico', 'image/x-icon'],
      ['/apple-touch-icon.png', 'image/png'],
      ['/logos/icon-192.png', 'image/png'],
      ['/logos/rokzy-events-og.jpg', 'image/jpeg'],
      ['/logos/rokzy-events-emblem-480.webp', 'image/webp'],
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(response.headers()['content-type'], path).toContain(type);
    }
  });

  test('every kind of page links the icons and the Open Graph image', async ({ request }) => {
    for (const path of ['/', '/fi', '/en/services', '/en/company', '/fi/ei-ole']) {
      const html = await (await request.get(path)).text();
      expect(html, path).toContain('<link rel="icon" href="/favicon.ico"');
      expect(html, path).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
      expect(html, path).toContain(
        `property="og:image" content="${origin}/logos/rokzy-events-og.jpg"`,
      );
      expect(html, path).toContain('property="og:image:width" content="1200"');
    }
  });

  test('the Open Graph alt text follows the page language', async ({ request }) => {
    expect(await (await request.get('/fi/tapahtumat')).text()).toContain(
      'property="og:image:alt" content="ROKZY EVENTS -logo"',
    );
    expect(await (await request.get('/en/events')).text()).toContain(
      'property="og:image:alt" content="ROKZY EVENTS logo"',
    );
  });
});

test.describe('logo', () => {
  test('the home page shows the emblem as its heading, with the slogan as text', async ({
    page,
  }) => {
    await page.goto('/fi');
    const heading = page.getByRole('heading', { level: 1, name: 'ROKZY EVENTS' });
    const logo = heading.getByRole('img', { name: 'ROKZY EVENTS' });
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute('fetchpriority', 'high');
    await expect
      .poll(() => logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.getByText('ROKZY EVENTS – Tapahtumia, jotka tuntuu.')).toBeVisible();

    // Fits the viewport without horizontal scrolling.
    const box = await logo.boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport && box.x >= 0 && box.x + box.width <= viewport.width).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport?.width ?? 0,
    );
  });

  test('the navigation bar logo is a home link with a comfortable touch target', async ({
    page,
  }) => {
    await page.goto('/en/events');
    const link = page.getByRole('link', { name: 'ROKZY EVENTS – home' }).filter({ visible: true });
    await expect(link).toHaveCount(1);
    const image = link.locator('img');
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await link.click();
    await expect(page).toHaveURL('/en');
  });
});
