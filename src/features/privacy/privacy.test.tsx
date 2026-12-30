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
  'Live & Lauteet -palvelun varaukset',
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
  'Live & Lauteet bookings',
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

  it.each([
    ['/fi/tietosuoja', 'Rekisterinpitäjä', ['Y-tunnus: 3659458-4', 'Kotipaikka: Joutsa']],
    ['/en/privacy', 'Controller', ['Business ID: 3659458-4', 'Domicile: Joutsa, Finland']],
  ])(
    '%s shows the confirmed controller details and email channel',
    async (path, section, lines) => {
      renderRoute(path);
      const region = await screen.findByRole('region', { name: section });
      for (const line of lines) expect(within(region).getByText(line)).toBeVisible();
      expect(within(region).getByRole('link', { name: 'rokzyevents@gmail.com' })).toHaveAttribute(
        'href',
        'mailto:rokzyevents@gmail.com',
      );
    },
  );

  it('offers the contact form first and email as an alternative, never one channel only', () => {
    expect(JSON.stringify(PRIVACY_NOTICE.fi)).toMatch(
      /ensisijaisesti verkkosivuston yhteydenottolomakkeella\. Voit lähettää ne myös sähköpostitse/,
    );
    expect(JSON.stringify(PRIVACY_NOTICE.en)).toMatch(
      /preferably through the website’s contact form\. You can also send them by email/,
    );
    for (const notice of Object.values(PRIVACY_NOTICE)) {
      expect(JSON.stringify(notice)).not.toMatch(/\bonly through\b|ainoastaan/i);
    }
  });

  it('describes the staged Live & Lauteet sharing without a GDPR role or contact details', () => {
    const fi = JSON.stringify(PRIVACY_NOTICE.fi);
    const en = JSON.stringify(PRIVACY_NOTICE.en);
    expect(fi).toMatch(/aluksi vain toivomasi päivän ja ajan/);
    expect(fi).toMatch(/Emme välitä alkuperäistä yhteydenottoviestiäsi automaattisesti/);
    expect(en).toMatch(/first share only the date and time you requested/);
    expect(en).toMatch(/We do not automatically forward your original enquiry in full/);
    for (const text of [fi, en]) {
      // The service provider's role is not decided: no processor/controller label.
      expect(text).not.toMatch(
        /käsittelijä|processor|itsenäinen rekisterinpitäjä|independent controller/i,
      );
      // The only email address in the notice is the company's; no phone numbers.
      expect(new Set(text.match(/[\w.+-]+@[\w.-]+/g))).toEqual(new Set(['rokzyevents@gmail.com']));
      expect(text).not.toMatch(/\+358|\b0\d{1,2}[ -]?\d{3}/);
    }
  });

  it('attributes the Akismet filtering to Netlify’s documentation and shows no review notes', () => {
    expect(JSON.stringify(PRIVACY_NOTICE.fi)).toMatch(
      /Netlifyn oman dokumentaation mukaan.*Akismet.*voidaan välittää/,
    );
    expect(JSON.stringify(PRIVACY_NOTICE.en)).toMatch(
      /According to Netlify’s own documentation.*Akismet.*may be sent/,
    );
    for (const notice of Object.values(PRIVACY_NOTICE)) {
      // Open questions stay in the internal review document, not on the page.
      expect(JSON.stringify(notice)).not.toMatch(
        /vielä|not yet|still being|luonnos|draft|vahvistamatta|to be confirmed/i,
      );
    }
  });

  it('shows the last-updated date in both languages', async () => {
    renderRoute('/fi/tietosuoja');
    expect(await screen.findByText('Päivitetty 31.12.2026')).toBeVisible();
    expect(PRIVACY_NOTICE.en.updated).toBe('Last updated 31 December 2026');
  });

  it('has the same sections in both languages and invents no unconfirmed details', () => {
    const ids = (language: 'fi' | 'en') =>
      PRIVACY_NOTICE[language].sections.map((section) => section.id);
    expect(ids('en')).toEqual(ids('fi'));
    for (const notice of Object.values(PRIVACY_NOTICE)) {
      const text = JSON.stringify(notice);
      // No postal address, fixed retention period, Workspace account or analytics purpose.
      expect(text).not.toMatch(/(?<!sähkö)postiosoite|postal address|katuosoite|street/i);
      expect(text).not.toMatch(/\b12 (kuukautta|months)\b/);
      expect(text).not.toMatch(/workspace/i);
      expect(text).not.toMatch(
        /kaikki tiedot käsitellään EU|all (data|processing)[^."]{0,20} in the EU/i,
      );
      expect(text).toMatch(/Yhdysvalloissa \(Ohio\)|United States \(Ohio\)/);
      // Annual review is a manual practice, not automated deletion.
      expect(text).toMatch(/käsin|manually/);
    }
  });
});
