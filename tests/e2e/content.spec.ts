import { expect, test, type Page } from '@playwright/test';

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

// Event data is empty until the client supplies the first event, so event detail pages
// are covered by the Vitest route tests with fixtures. Here: listing and tab behaviour.
test.describe('events listing', () => {
  test('Upcoming is selected by default and tabs switch without a reload', async ({ page }) => {
    await page.goto('/en/events');
    const upcoming = page.getByRole('tab', { name: 'Upcoming' });
    const past = page.getByRole('tab', { name: 'Past' });
    await expect(upcoming).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.getByText(/^Something new, original and atmospheric is coming…/),
    ).toBeVisible();

    // A marker on window would be lost on a full page reload.
    await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
    await past.click();
    await expect(past).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/\/en\/events\?tab=past$/);
    await expect(page.getByText('There are no past events yet.')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(
      true,
    );

    await page.reload();
    await expect(page.getByRole('tab', { name: 'Past' })).toHaveAttribute('aria-selected', 'true');
  });

  test('tabs work with the keyboard', async ({ page }) => {
    await page.goto('/fi/tapahtumat');
    const upcoming = page.getByRole('tab', { name: 'Tulevat' });
    await upcoming.focus();
    await page.keyboard.press('ArrowRight');
    const past = page.getByRole('tab', { name: 'Menneet' });
    await expect(past).toBeFocused();
    await expect(past).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(upcoming).toBeFocused();
    await expect(upcoming).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('services and Live & Lauteet', () => {
  test('card opens the detail page, which survives reload', async ({ page }) => {
    await page.goto('/fi/palvelut');
    await page.getByRole('link', { name: 'Live & Lauteet' }).click();
    await expect(page).toHaveURL(/\/fi\/palvelut\/live-ja-lauteet$/);
    await expect(h1(page)).toHaveText('Live & Lauteet');
    await page.reload();
    await expect(h1(page)).toHaveText('Live & Lauteet');
    await expect(page.getByRole('link', { name: 'Tiedustele ja varaa' })).toBeVisible();
  });

  test('clicking anywhere on the card navigates', async ({ page }) => {
    await page.goto('/en/services');
    const card = page.locator('article', {
      has: page.getByRole('link', { name: 'Live & Lauteet' }),
    });
    const box = (await card.boundingBox())!;
    // Click the image area, well away from the title link text.
    await page.mouse.click(box.x + box.width / 2, box.y + 20);
    await expect(page).toHaveURL(/\/en\/services\/live-and-lauteet$/);
  });

  test('English detail page loads directly', async ({ page }) => {
    await page.goto('/en/services/live-and-lauteet');
    await expect(h1(page)).toHaveText('Live & Lauteet');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('CTA preselects the contact subject, which stays changeable', async ({ page }) => {
    await page.goto('/en/services/live-and-lauteet');
    await page.getByRole('link', { name: 'Enquire and book' }).click();
    await expect(page).toHaveURL(/\/en\/contact\?subject=live-lauteet$/);
    const subject = page.getByRole('combobox', { name: 'Subject' });
    await expect(subject).toHaveValue('live-lauteet');
    await subject.selectOption({ label: 'General enquiry' });
    await expect(subject).toHaveValue('general');
  });

  test('contact page with a subject survives reload', async ({ page }) => {
    await page.goto('/fi/yhteydenotto?subject=live-lauteet');
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Aihe' })).toHaveValue('live-lauteet');
  });

  test('unknown service slug shows the branded 404', async ({ page }) => {
    await page.goto('/fi/palvelut/ei-ole');
    await expect(h1(page)).toHaveText('Sivua ei löytynyt');
  });
});

test.describe('language switching on detail pages', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop footer');

  test('keeps the equivalent service page', async ({ page }) => {
    await page.goto('/fi/palvelut/live-ja-lauteet');
    await page.getByTestId('desktop-footer').getByRole('link', { name: 'EN – English' }).click();
    await expect(page).toHaveURL(/\/en\/services\/live-and-lauteet$/);
    await expect(page.getByRole('link', { name: 'Enquire and book' })).toBeVisible();
  });
});
