import { expect, test, type Page } from '@playwright/test';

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

test.describe('root redirect', () => {
  test.describe('Finnish browser', () => {
    test.use({ locale: 'fi-FI' });
    test('redirects to /fi', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/fi$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'fi');
    });

    test('a saved preference wins over the browser language', async ({ page }) => {
      await page.addInitScript(() => window.localStorage.setItem('rokzy.language', 'en'));
      await page.goto('/');
      await expect(page).toHaveURL(/\/en$/);
    });
  });

  test.describe('English browser', () => {
    test.use({ locale: 'en-GB' });
    test('redirects to /en', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/en$/);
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
