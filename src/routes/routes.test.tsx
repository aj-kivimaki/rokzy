import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRoute } from '../test/renderRoute';
import { LANGUAGE_COOKIE_NAME, LANGUAGE_STORAGE_KEY } from '../utils/languagePreference';

function mockBrowserLanguages(languages: string[]) {
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(languages);
}

const desktopFooter = () => within(screen.getByTestId('desktop-footer'));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('root redirect', () => {
  it('uses the saved preference first', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    mockBrowserLanguages(['fi-FI']);
    const { router } = renderRoute('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/en'));
  });

  it.each(['fi', 'en'] as const)('uses the nf_lang cookie %s first', async (language) => {
    document.cookie = `${LANGUAGE_COOKIE_NAME}=${language}; Path=/`;
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language === 'fi' ? 'en' : 'fi');
    mockBrowserLanguages([language === 'fi' ? 'en-GB' : 'fi-FI']);
    const { router } = renderRoute('/');
    await waitFor(() => expect(router.state.location.pathname).toBe(`/${language}`));
  });

  it('uses an English browser language', async () => {
    mockBrowserLanguages(['en-US']);
    const { router } = renderRoute('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/en'));
  });

  it('falls back to Finnish for other browser languages', async () => {
    mockBrowserLanguages(['sv-SE']);
    const { router } = renderRoute('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/fi'));
  });
});

describe('localised routes', () => {
  it.each([
    ['/fi/tapahtumat', 'Tapahtumat', 'fi'],
    ['/fi/palvelut', 'Palvelut', 'fi'],
    ['/fi/yritys', 'Yritys', 'fi'],
    ['/fi/yhteydenotto', 'Yhteydenotto', 'fi'],
    ['/fi/tietosuoja', 'Tietosuoja', 'fi'],
    ['/en/events', 'Events', 'en'],
    ['/en/services', 'Services', 'en'],
    ['/en/company', 'Company', 'en'],
    ['/en/contact', 'Contact', 'en'],
    ['/en/privacy', 'Privacy', 'en'],
  ])('%s renders "%s" in %s', async (path, heading, lang) => {
    renderRoute(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe(lang);
  });

  it('renders the home page logo and slogan', async () => {
    renderRoute('/fi');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'ROKZY EVENTS' }),
    ).toBeInTheDocument();
    expect(screen.getByText('ROKZY EVENTS – Tapahtumia, jotka tuntuu.')).toBeInTheDocument();
  });

  it('marks the active navigation link', async () => {
    renderRoute('/en/services');
    await screen.findByRole('heading', { level: 1, name: 'Services' });
    expect(desktopFooter().getByRole('link', { name: 'Services' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('404', () => {
  it('links to /fi from an unknown Finnish route', async () => {
    renderRoute('/fi/ei-ole');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sivua ei löytynyt' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Siirry etusivulle' })).toHaveAttribute('href', '/fi');
  });

  it('links to /en from an unknown English route', async () => {
    renderRoute('/en/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute(
      'href',
      '/en',
    );
  });

  it('renders 404 for an unknown event slug', async () => {
    renderRoute('/en/events/not-a-real-event');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  });

  it('uses the detected language outside /fi and /en', async () => {
    mockBrowserLanguages(['en-GB']);
    renderRoute('/de/something');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  });
});

describe('language switcher', () => {
  it('keeps the equivalent page and saves the choice', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/fi/yritys');
    await screen.findByRole('heading', { level: 1, name: 'Yritys' });

    await user.click(desktopFooter().getByRole('link', { name: /^EN/ }));

    await screen.findByRole('heading', { level: 1, name: 'Company' });
    expect(router.state.location.pathname).toBe('/en/company');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(document.cookie).toContain(`${LANGUAGE_COOKIE_NAME}=en`);
    expect(document.documentElement.lang).toBe('en');
  });

  it('goes to the target home page when no equivalent exists', async () => {
    renderRoute('/fi/tapahtumat/ei-ole');
    await screen.findByRole('heading', { level: 1, name: 'Sivua ei löytynyt' });
    expect(desktopFooter().getByRole('link', { name: /^EN/ })).toHaveAttribute('href', '/en');
  });

  it('marks the current language', async () => {
    renderRoute('/en');
    await screen.findByRole('heading', { level: 1 });
    expect(desktopFooter().getByRole('link', { name: 'EN – English' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(desktopFooter().getByRole('link', { name: 'FI – Suomi' })).not.toHaveAttribute(
      'aria-current',
    );
  });
});
