import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fixtureServices } from '../../test/fixtures/content';
import { renderRoute } from '../../test/renderRoute';
import type { ServiceItem } from './data/services';

// Real data by default; individual tests can swap in fixtures.
const data = vi.hoisted(() => ({ services: undefined as ServiceItem[] | undefined }));
vi.mock('./data/services', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./data/services')>();
  return {
    get services() {
      return data.services ?? actual.services;
    },
  };
});

afterEach(() => {
  data.services = undefined;
});

const desktopFooter = () => within(screen.getByTestId('desktop-footer'));

describe('services listing', () => {
  it('shows Live & Lauteet as a card linking to its page', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/fi/palvelut');
    await screen.findByRole('heading', { level: 1, name: 'Palvelut' });

    const link = screen.getByRole('link', { name: 'Live & Lauteet' });
    expect(link).toHaveAttribute('href', '/fi/palvelut/live-ja-lauteet');
    expect(
      within(link.closest('article')!).getByText(/^Yksityinen livemusiikkielämys/),
    ).toBeInTheDocument();

    await user.click(link);
    await screen.findByRole('heading', { level: 1, name: 'Live & Lauteet' });
    expect(router.state.location.pathname).toBe('/fi/palvelut/live-ja-lauteet');
  });

  it('follows the explicit display order', async () => {
    data.services = fixtureServices;
    renderRoute('/en/services');
    await screen.findByRole('heading', { level: 1, name: 'Services' });
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['charlie EN', 'alpha EN', 'bravo EN']);
  });

  it.each([
    ['/fi/palvelut', 'Palveluita ei ole vielä julkaistu.'],
    ['/en/services', 'No services have been published yet.'],
  ])('%s shows an empty state without services', async (path, text) => {
    data.services = [];
    renderRoute(path);
    expect(await screen.findByText(text)).toBeVisible();
  });
});

describe('Live & Lauteet detail page', () => {
  it('renders Finnish content with a marked placeholder', async () => {
    renderRoute('/fi/palvelut/live-ja-lauteet');
    await screen.findByRole('heading', { level: 1, name: 'Live & Lauteet' });
    expect(screen.getByText(/järjestetään yksityisellä mökkialueella Joutsassa/)).toBeVisible();
    expect(screen.getByText(/^\[PAIKKAMERKKI\]/)).toBeVisible();
    expect(screen.getByText('Ystäväporukoille, työyhteisöille ja virkistyspäiviin')).toBeVisible();
    expect(screen.getByRole('link', { name: /Kaikki palvelut/ })).toHaveAttribute(
      'href',
      '/fi/palvelut',
    );
  });

  it('renders English content', async () => {
    renderRoute('/en/services/live-and-lauteet');
    await screen.findByRole('heading', { level: 1, name: 'Live & Lauteet' });
    expect(screen.getByText(/takes place at a private cabin area in Joutsa/)).toBeVisible();
    expect(screen.getByText(/^\[PLACEHOLDER\]/)).toBeVisible();
    expect(screen.queryByText(/Joutsassa/)).not.toBeInTheDocument();
  });

  it.each([
    [
      '/fi/palvelut/live-ja-lauteet',
      'Tiedustele ja varaa',
      '/fi/yhteydenotto?subject=live-lauteet',
    ],
    ['/en/services/live-and-lauteet', 'Enquire and book', '/en/contact?subject=live-lauteet'],
  ])('%s has the CTA "%s"', async (path, label, href) => {
    renderRoute(path);
    await screen.findByRole('heading', { level: 1, name: 'Live & Lauteet' });
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
  });

  it('CTA opens the contact page with the subject preselected and changeable', async () => {
    const user = userEvent.setup();
    renderRoute('/en/services/live-and-lauteet');
    await screen.findByRole('heading', { level: 1, name: 'Live & Lauteet' });

    await user.click(screen.getByRole('link', { name: 'Enquire and book' }));

    await screen.findByRole('heading', { level: 1, name: 'Contact' });
    const subject = screen.getByRole('combobox', { name: 'Subject' });
    expect(subject).toHaveValue('live-lauteet');

    await user.selectOptions(subject, 'General enquiry');
    expect(subject).toHaveValue('general');
  });

  it('switches language to the equivalent service page', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/fi/palvelut/live-ja-lauteet');
    await screen.findByRole('heading', { level: 1, name: 'Live & Lauteet' });

    await user.click(desktopFooter().getByRole('link', { name: /^EN/ }));

    await screen.findByText(/takes place at a private cabin area/);
    expect(router.state.location.pathname).toBe('/en/services/live-and-lauteet');
  });

  it('renders a marked image placeholder while the client image is pending', async () => {
    renderRoute('/en/services/live-and-lauteet');
    await screen.findByRole('heading', { level: 1, name: 'Live & Lauteet' });
    expect(screen.getByText('[Placeholder] Image coming soon')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it.each([
    ['/en/services/not-a-service', 'Page not found'],
    ['/en/services/live-ja-lauteet', 'Page not found'], // Finnish slug under English URL
    ['/fi/palvelut/live-and-lauteet', 'Sivua ei löytynyt'],
  ])('%s renders the branded 404', async (path, heading) => {
    renderRoute(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });
});

describe('contact subject', () => {
  it.each([
    ['/fi/yhteydenotto', 'Aihe', ''],
    ['/fi/yhteydenotto?subject=live-lauteet', 'Aihe', 'live-lauteet'],
    ['/en/contact?subject=unknown', 'Subject', ''],
  ])('%s preselects "%s" = "%s"', async (path, label, value) => {
    renderRoute(path);
    expect(await screen.findByRole('combobox', { name: label })).toHaveValue(value);
  });

  it('lists the subjects in the page language', async () => {
    renderRoute('/fi/yhteydenotto');
    const select = await screen.findByRole('combobox', { name: 'Aihe' });
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Valitse aihe', 'Live & Lauteet', 'Yleinen tiedustelu', 'Muu palvelutiedustelu']);
  });
});
