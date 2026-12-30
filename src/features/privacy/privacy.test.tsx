import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/renderRoute';
import { PRIVACY_NOTICE } from './data/privacyNotice';

const FI_HEADINGS = [
  'Rekisterinpitäjä',
  'Mitä tietoja käsittelemme',
  'Käyttötarkoitukset',
  'Käsittelyn oikeusperuste',
  'Vastaanottajat ja palveluntarjoajat',
  'Tietojen siirto EU:n ja ETA:n ulkopuolelle',
  'Säilytysaika',
  'Evästeet ja selaimen tallennustila',
  'Oikeutesi',
  'Tietoturva',
  'Muutokset',
];

const EN_HEADINGS = [
  'Controller',
  'Data we process',
  'Purposes',
  'Legal basis',
  'Recipients and service providers',
  'Transfers outside the EU/EEA',
  'Retention',
  'Cookies and browser storage',
  'Your rights',
  'Security',
  'Changes',
];

const sectionText = (name: string) => screen.getByRole('region', { name }).textContent ?? '';

describe('privacy notice', () => {
  it('renders the Finnish notice with every section and no placeholder', async () => {
    renderRoute('/fi/tietosuoja');
    await screen.findByRole('heading', { level: 1, name: 'Tietosuoja' });
    expect(screen.getByText('Tietosuojaseloste')).toBeVisible();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(FI_HEADINGS);
    expect(screen.getByText('ROKZY EVENTS OY (osakeyhtiö)')).toBeVisible();
    expect(sectionText('Evästeet ja selaimen tallennustila')).toMatch(/nf_lang.*vuoden/);
    expect(sectionText('Evästeet ja selaimen tallennustila')).toContain('rokzy.language');
    expect(sectionText('Oikeutesi')).toContain('tietosuojavaltuutetun toimistolle');
    expect(document.body).not.toHaveTextContent(/paikkamerkki|placeholder/i);
  });

  it('renders the English notice with every section and no placeholder', async () => {
    renderRoute('/en/privacy');
    await screen.findByRole('heading', { level: 1, name: 'Privacy' });
    expect(screen.getByText('Privacy notice')).toBeVisible();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(EN_HEADINGS);
    expect(
      screen.getByText('ROKZY EVENTS OY (a Finnish limited company, osakeyhtiö)'),
    ).toBeVisible();
    expect(sectionText('Cookies and browser storage')).toMatch(/nf_lang.*one year/);
    expect(sectionText('Your rights')).toContain('Data Protection Ombudsman');
    expect(document.body).not.toHaveTextContent(/paikkamerkki|placeholder/i);
  });

  it.each([
    ['/fi/tietosuoja', 'Rekisterinpitäjä', 'Siirry yhteydenottolomakkeeseen', '/fi/yhteydenotto'],
    ['/en/privacy', 'Controller', 'Go to the contact form', '/en/contact'],
  ])('%s links to the contact form in the same language', async (path, section, link, href) => {
    renderRoute(path);
    const region = await screen.findByRole('region', { name: section });
    expect(within(region).getByRole('link', { name: link })).toHaveAttribute('href', href);
  });

  it('offers the contact form for requests without making it the only channel', () => {
    expect(JSON.stringify(PRIVACY_NOTICE.fi)).toContain('se ei ole ainoa tapa esittää pyyntö');
    expect(JSON.stringify(PRIVACY_NOTICE.en)).toContain('it is not the only way to make a request');
    for (const notice of Object.values(PRIVACY_NOTICE)) {
      expect(JSON.stringify(notice)).not.toMatch(/\bonly through\b|ainoastaan/i);
    }
  });

  it('separates the verified Akismet filtering from what is not verified about it', () => {
    expect(JSON.stringify(PRIVACY_NOTICE.fi)).toMatch(
      /Netlifyn oman dokumentaation mukaan.*Akismet.*Emme ole vielä varmistaneet/,
    );
    expect(JSON.stringify(PRIVACY_NOTICE.en)).toMatch(
      /According to Netlify’s own documentation.*Akismet.*We have not yet verified/,
    );
  });

  it('shows the last-updated date in both languages', async () => {
    renderRoute('/fi/tietosuoja');
    expect(await screen.findByText('Päivitetty 31.12.2026')).toBeVisible();
    expect(PRIVACY_NOTICE.en.updated).toBe('Last updated 31 December 2026');
  });

  it('has the same sections in both languages and invents no company details', () => {
    const ids = (language: 'fi' | 'en') =>
      PRIVACY_NOTICE[language].sections.map((section) => section.id);
    expect(ids('en')).toEqual(ids('fi'));
    for (const notice of Object.values(PRIVACY_NOTICE)) {
      const text = JSON.stringify(notice);
      // No business ID, email address or proposed retention period until the company confirms them.
      expect(text).not.toMatch(/\d{7}-\d|@|y-tunnus|business id/i);
      expect(text).not.toMatch(/\b12 (kuukautta|months)\b/);
    }
  });
});
