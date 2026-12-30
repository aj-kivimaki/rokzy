import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page, type Request } from '@playwright/test';

/**
 * Contact form in a real browser. The Netlify Forms POST is intercepted: no submission
 * reaches Netlify and no email is sent. Production email delivery is verified separately
 * (see netlify/functions/README.md).
 */

type Outcome = { status: number } | 'abort';

/** The contact form's POST target (CONTACT_FORM_ENDPOINT), deliberately not `/`. */
const ENDPOINT = '/fi';

/** Intercepts form POSTs to the endpoint and records them. GETs pass through to the preview server. */
async function interceptSubmissions(page: Page, outcomes: Outcome[]) {
  const posts: Request[] = [];
  await page.route(
    (url) => url.pathname === ENDPOINT,
    async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      posts.push(route.request());
      const outcome = outcomes.shift() ?? { status: 200 };
      if (outcome === 'abort') return route.abort('failed');
      // Small delay so the loading state is observable.
      await new Promise((resolve) => setTimeout(resolve, 300));
      return route.fulfill({ status: outcome.status, body: '' });
    },
  );
  return posts;
}

async function fillForm(page: Page, labels: Record<'name' | 'email' | 'message', string>) {
  await page.getByRole('textbox', { name: labels.name }).fill('Maija Meikäläinen');
  await page.getByRole('textbox', { name: labels.email }).fill('maija@example.com');
  await page.getByRole('textbox', { name: labels.message }).fill('Hei!\nKiinnostaisi keikka.');
}

const EN = { name: 'Name', email: 'Email', message: 'Message' };
const FI = { name: 'Nimi', email: 'Sähköposti', message: 'Viesti' };

// The root shell is read from disk: the edge function 302s `/`, but Netlify parses dist/index.html for
// the blueprint at deploy time.
for (const path of ['dist/index.html', ENDPOINT]) {
  test(`the production build serves the Netlify Forms blueprint at ${path}`, async ({
    request,
  }) => {
    const html = path.startsWith('dist/')
      ? readFileSync(resolve(path), 'utf8')
      : await (await request.get(path)).text();
    expect(html).toMatch(
      /<form name="contact" data-netlify="true" netlify-honeypot="bot-field" hidden>/,
    );
    for (const field of ['name', 'email', 'phone', 'subject', 'message', 'language', 'bot-field']) {
      expect(html).toContain(`name="${field}"`);
    }
  });
}

test('the form endpoint is a real page that is not redirected', async ({ request }) => {
  const response = await request.get(ENDPOINT, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers().location).toBeUndefined();
  // The preview server accepts form POSTs on the endpoint only (the `/` redirect is for
  // GET and HEAD there; the form never posts to `/`).
  expect((await request.post(ENDPOINT, { form: { 'form-name': 'contact' } })).status()).toBe(200);
  expect((await request.post('/', { form: { 'form-name': 'contact' } })).status()).toBe(405);
});

test.describe('contact form', () => {
  test('validates in English and keeps entered values', async ({ page }) => {
    const posts = await interceptSubmissions(page, []);
    await page.goto('/en/contact');
    await page.getByRole('textbox', { name: 'Email' }).fill('not-an-email');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused();
    await expect(page.getByText('Enter your name.')).toBeVisible();
    await expect(
      page.getByText('Enter a valid email address, for example name@example.com.'),
    ).toBeVisible();
    await expect(page.getByText('Choose a subject.')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue('not-an-email');
    expect(posts).toHaveLength(0);
  });

  test('validates in Finnish', async ({ page }) => {
    await page.goto('/fi/yhteydenotto');
    await page.getByRole('button', { name: 'Lähetä viesti' }).click();
    await expect(page.getByText('Kirjoita nimesi.')).toBeVisible();
    await expect(page.getByText('Kirjoita viestisi.')).toBeVisible();
  });

  test('submits in Finnish with a loading state and shows success', async ({ page }) => {
    const posts = await interceptSubmissions(page, [{ status: 200 }]);
    await page.goto('/fi/yhteydenotto?subject=live-lauteet');
    await expect(page.getByRole('combobox', { name: 'Aihe' })).toHaveValue('live-lauteet');
    await fillForm(page, FI);

    const submit = page.getByRole('button', { name: 'Lähetä viesti' });
    await submit.click();
    await expect(page.getByRole('button', { name: 'Lähetetään…' })).toBeDisabled();
    await expect(page.getByRole('heading', { name: 'Viesti lähetetty' })).toBeFocused();
    await expect(
      page.getByText(
        'Kiitos yhteydenotostasi. Olemme vastaanottaneet viestisi ja palaamme asiaan mahdollisimman pian.',
      ),
    ).toBeVisible();

    expect(posts).toHaveLength(1);
    const post = posts[0]!;
    expect(post.headers()['content-type']).toBe('application/x-www-form-urlencoded');
    expect(Object.fromEntries(new URLSearchParams(post.postData() ?? ''))).toEqual({
      'form-name': 'contact',
      name: 'Maija Meikäläinen',
      email: 'maija@example.com',
      phone: '',
      subject: 'live-lauteet',
      message: 'Hei!\nKiinnostaisi keikka.',
      language: 'fi',
      'bot-field': '',
    });
  });

  test('shows an error in English, keeps values and succeeds on retry', async ({ page }) => {
    const posts = await interceptSubmissions(page, [{ status: 500 }, { status: 200 }]);
    await page.goto('/en/contact');
    await fillForm(page, EN);
    await page
      .getByRole('combobox', { name: 'Subject' })
      .selectOption({ label: 'General enquiry' });
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.getByRole('alert')).toHaveText(
      'Sorry, your message could not be sent. Please check your connection and try again in a moment.',
    );
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Maija Meikäläinen');

    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();
    expect(posts).toHaveLength(2);
  });

  test('handles a network failure', async ({ page }) => {
    await interceptSubmissions(page, ['abort']);
    await page.goto('/en/contact?subject=general');
    await fillForm(page, EN);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('alert')).toContainText('could not be sent');
  });

  test('a double click submits once', async ({ page }) => {
    const posts = await interceptSubmissions(page, [{ status: 200 }]);
    await page.goto('/en/contact?subject=general');
    await fillForm(page, EN);
    await page.getByRole('button', { name: 'Send message' }).dblclick();
    await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();
    expect(posts).toHaveLength(1);
  });
});

test.describe('contact subject', () => {
  test('Live & Lauteet CTA preselects the subject and survives a language switch', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/en/services/live-and-lauteet');
    await page.getByRole('link', { name: 'Enquire and book' }).click();
    await expect(page).toHaveURL(/\/en\/contact\?subject=live-lauteet$/);
    const subject = page.getByRole('combobox', { name: 'Subject' });
    await expect(subject).toHaveValue('live-lauteet');

    await subject.selectOption({ label: 'Other service enquiry' });
    await expect(page).toHaveURL(/\/en\/contact\?subject=other-service$/);

    if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('link', { name: /^FI/ }).filter({ visible: true }).click();

    await expect(page).toHaveURL(/\/fi\/yhteydenotto\?subject=other-service$/);
    await expect(page.getByRole('combobox', { name: 'Aihe' })).toHaveValue('other-service');
    await expect(page.getByRole('combobox', { name: 'Aihe' })).toContainText(
      'Muu palvelutiedustelu',
    );
  });

  test('an unknown subject falls back to the prompt and is not carried over', async ({ page }) => {
    await page.goto('/fi/yhteydenotto?subject=evil');
    await expect(page.getByRole('combobox', { name: 'Aihe' })).toHaveValue('');
    // Attribute locator: on mobile the switcher is inside the closed menu.
    const english = page.locator('a[hreflang="en"]').first();
    await expect(english).toHaveAttribute('href', '/en/contact');
  });
});
