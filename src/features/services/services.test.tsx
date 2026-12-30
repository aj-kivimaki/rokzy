import { screen, waitFor, within } from '@testing-library/react';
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

const NAME = 'Live & Lauteet';
const FI_TAGLINE = 'Yksityinen live-musiikkielämys, joka tuntuu';
const EN_TAGLINE = 'A private live music experience that moves you';

const desktopFooter = () => within(screen.getByTestId('desktop-footer'));

describe('services listing', () => {
  it('shows Live & Lauteet as a card linking to its page', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/fi/palvelut');
    await screen.findByRole('heading', { level: 1, name: 'Palvelut' });

    const link = screen.getByRole('link', { name: NAME });
    expect(link).toHaveAttribute('href', '/fi/palvelut/live-ja-lauteet');
    const card = within(link.closest('article')!);
    expect(card.getByRole('heading', { level: 2, name: NAME })).toBeInTheDocument();
    expect(card.getByText(FI_TAGLINE)).toBeInTheDocument();
    expect(card.getByText(/^Live & Lauteet on ainutlaatuinen elämys/)).toBeInTheDocument();

    await user.click(link);
    await screen.findByRole('heading', { level: 1, name: NAME });
    expect(router.state.location.pathname).toBe('/fi/palvelut/live-ja-lauteet');
  });

  it('follows the explicit display order', async () => {
    data.services = fixtureServices;
    renderRoute('/en/services');
    await screen.findByRole('heading', { level: 1, name: 'Services' });
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['charlie EN', 'alpha EN', 'bravo EN']);
  });

  it('shows the English tagline under the card heading', async () => {
    renderRoute('/en/services');
    const heading = await screen.findByRole('heading', { level: 2, name: NAME });
    expect(heading.nextElementSibling).toHaveTextContent(EN_TAGLINE);
  });

  it.each([
    [
      '/fi/palvelut',
      'ROKZY EVENTS kehittää palvelutarjontaansa vaiheittain. Uusia tapahtuma- ja tuotantopalveluita julkaistaan toiminnan kasvaessa.',
    ],
    [
      '/en/services',
      'ROKZY EVENTS is developing its range of services step by step. New event and production services will be introduced as the business grows.',
    ],
  ])('%s shows the service development note', async (path, text) => {
    renderRoute(path);
    expect(await screen.findByText(text)).toBeVisible();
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
  it('renders the approved Finnish content', async () => {
    renderRoute('/fi/palvelut/live-ja-lauteet');
    const heading = await screen.findByRole('heading', { level: 1, name: NAME });
    expect(heading.nextElementSibling).toHaveTextContent(FI_TAGLINE);
    expect(screen.getAllByText(FI_TAGLINE)).toHaveLength(1);
    await waitFor(() => expect(document.title).toBe(`${NAME} – ${FI_TAGLINE} | ROKZY EVENTS`));
    expect(
      screen.getByText(/Palvelu toteutetaan yksityisellä mökkialueella Joutsassa\./),
    ).toBeVisible();
    // Removed as redundant: the booking button below the text serves this purpose.
    expect(screen.queryByText('Lisätietoja ja varaukset sähköpostitse.')).not.toBeInTheDocument();
    expect(screen.queryByText(/PAIKKAMERKKI/)).not.toBeInTheDocument();
    expect(screen.getByText('Ystäväporukoille, työyhteisöille ja virkistyspäiviin')).toBeVisible();
    expect(screen.getByRole('link', { name: /Kaikki palvelut/ })).toHaveAttribute(
      'href',
      '/fi/palvelut',
    );
  });

  it('renders English content', async () => {
    renderRoute('/en/services/live-and-lauteet');
    const heading = await screen.findByRole('heading', { level: 1, name: NAME });
    expect(heading.nextElementSibling).toHaveTextContent(EN_TAGLINE);
    expect(screen.getAllByText(EN_TAGLINE)).toHaveLength(1);
    await waitFor(() => expect(document.title).toBe(`${NAME} – ${EN_TAGLINE} | ROKZY EVENTS`));
    expect(
      screen.getByText(/takes place at a private cottage venue in Joutsa, Finland\./),
    ).toBeVisible();
    expect(screen.getByText('Private cottage venue in Joutsa, Finland')).toBeVisible();
    expect(
      screen.queryByText('For further information and bookings, please contact us by email.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/PLACEHOLDER/)).not.toBeInTheDocument();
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
    await screen.findByRole('heading', { level: 1, name: NAME });
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
  });

  it('CTA opens the contact page with the subject preselected and changeable', async () => {
    const user = userEvent.setup();
    renderRoute('/en/services/live-and-lauteet');
    await screen.findByRole('heading', { level: 1, name: NAME });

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
    await screen.findByRole('heading', { level: 1, name: NAME });

    await user.click(desktopFooter().getByRole('link', { name: /^EN/ }));

    await screen.findByRole('heading', { level: 1, name: NAME });
    expect(router.state.location.pathname).toBe('/en/services/live-and-lauteet');
  });

  it('renders a marked image placeholder while the client image is pending', async () => {
    renderRoute('/en/services/live-and-lauteet');
    await screen.findByRole('heading', { level: 1, name: NAME });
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
