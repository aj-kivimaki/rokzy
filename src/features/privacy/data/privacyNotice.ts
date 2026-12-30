import type { Localized } from '../../../data/types';
import type { PageKey } from '../../../routes/routeTable';

/**
 * Privacy notice copy (Finnish and English). Describes only what the implementation
 * actually does (see docs/Privacy_Contact_Form_Review.md, "Verified implementation
 * facts"). Details the company has not confirmed yet (business ID, postal address,
 * retention periods, provider locations and safeguards) are deliberately left out or
 * described as pending; they are listed under "Still requiring company confirmation" in
 * that document. Update `updated` whenever the wording changes.
 */

export type PrivacyBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: readonly string[] }
  /** A paragraph holding one internal link to a site page in the notice's language. */
  | { type: 'link'; page: PageKey; text: string };

export interface PrivacySection {
  /** Stable id, also the heading's anchor (`#privacy-controller`). Same in both languages. */
  id: string;
  heading: string;
  blocks: readonly PrivacyBlock[];
}

export interface PrivacyNotice {
  subtitle: string;
  intro: string;
  sections: readonly PrivacySection[];
  /** Shown at the end of the notice, e.g. "Päivitetty 31.12.2026". */
  updated: string;
}

const p = (text: string): PrivacyBlock => ({ type: 'paragraph', text });
const list = (...items: string[]): PrivacyBlock => ({ type: 'list', items });

export const PRIVACY_NOTICE: Localized<PrivacyNotice> = {
  fi: {
    subtitle: 'Tietosuojaseloste',
    intro:
      'Tässä selosteessa kerromme, miten käsittelemme henkilötietojasi, kun otat meihin yhteyttä verkkosivuston yhteydenottolomakkeella, ja mitä sivusto tallentaa selaimeesi.',
    sections: [
      {
        id: 'controller',
        heading: 'Rekisterinpitäjä',
        blocks: [
          p('ROKZY EVENTS OY (osakeyhtiö)'),
          p('Verkkosivusto: www.rokzyevents.com'),
          p(
            'Tietosuojaa koskevat kysymykset ja pyynnöt, myös alla kuvattuja oikeuksiasi koskevat pyynnöt, voit lähettää verkkosivuston yhteydenottolomakkeella. Lomake on helpoin tapa tavoittaa meidät, mutta se ei ole ainoa tapa esittää pyyntö.',
          ),
          { type: 'link', page: 'contact', text: 'Siirry yhteydenottolomakkeeseen' },
        ],
      },
      {
        id: 'data',
        heading: 'Mitä tietoja käsittelemme',
        blocks: [
          p('Kun lähetät yhteydenottolomakkeen, käsittelemme seuraavia tietoja:'),
          list(
            'nimi',
            'sähköpostiosoite',
            'puhelinnumero, jos annat sen (vapaaehtoinen)',
            'valitsemasi aihe',
            'viestisi',
            'sivuston kieli (suomi tai englanti), jolla lomake lähetettiin.',
          ),
          p(
            'Nimi, sähköpostiosoite, aihe ja viesti tarvitaan, jotta voimme vastata yhteydenottoosi.',
          ),
          p(
            'Netlifyn oman dokumentaation mukaan kaikki lomakelähetykset tarkistetaan roskapostin varalta Akismet-palvelulla, ja roskapostiksi tunnistetut lähetykset tallennetaan erilliseen listaan. Emme ole vielä varmistaneet, mitä tietoja tarkistuksessa välitetään Akismetille tai missä niitä käsitellään. Netlify voi lisäksi käsitellä muita lähetykseen liittyviä teknisiä tietoja.',
          ),
          p(
            'Kuten kaikilla verkkosivustoilla, sivuston palvelin käsittelee sivuja näyttäessään teknisesti tarpeellisia tietoja, kuten IP-osoitetta ja selaimen tietoja.',
          ),
        ],
      },
      {
        id: 'purposes',
        heading: 'Käyttötarkoitukset',
        blocks: [
          p('Käytämme tietoja:'),
          list(
            'yhteydenottojen käsittelyyn ja niihin vastaamiseen',
            'varaus- ja palvelupyyntöjen käsittelyyn',
            'asiakasviestintään',
            'roskapostin torjuntaan ja yhteydenottolomakkeen toiminnan ylläpitoon, esimerkiksi automaattisen vahvistusviestin lähettämiseen.',
          ),
          p(
            'Emme käytä tietoja markkinointiin emmekä profilointiin, emmekä tee niiden perusteella automaattisia päätöksiä.',
          ),
        ],
      },
      {
        id: 'legal-basis',
        heading: 'Käsittelyn oikeusperuste',
        blocks: [
          p('Käsittely ei perustu suostumukseen. Se perustuu:'),
          list(
            'oikeutettuun etuumme vastata meille lähetettyihin yhteydenottoihin, hoitaa asiakasviestintää sekä torjua roskapostia ja pitää lomake toiminnassa',
            'varauksia ja palveluita koskevissa yhteydenotoissa lisäksi toimenpiteisiin, jotka tehdään pyynnöstäsi ennen sopimuksen tekemistä, tai sopimuksen täytäntöönpanoon.',
          ),
        ],
      },
      {
        id: 'recipients',
        heading: 'Vastaanottajat ja palveluntarjoajat',
        blocks: [
          p(
            'Yhteydenotoista vastaa rekisterinpitäjänä ROKZY EVENTS OY. Käytämme seuraavia palveluntarjoajia, jotka käsittelevät tietoja tarjotessaan palvelujaan meille:',
          ),
          list(
            'Netlify ylläpitää sivustoa. Netlify Forms vastaanottaa ja tallentaa lomakelähetykset, Netlify Functions käsittelee lähetykset ja sähköpostien lähettämisen, ja Netlify Blobs säilyttää väliaikaisen kopion lähetyksestä sähköpostien uudelleenlähetystä varten sekä tiedot sähköpostien toimitustilasta.',
            'Brevo lähettää alla kuvatut kaksi sähköpostia ja saa niihin sisältyvät tiedot.',
            'Yrityksemme sähköpostipalvelu vastaanottaa ilmoitukset uusista yhteydenotoista.',
          ),
          p('Jokaisesta lähetetystä lomakkeesta lähtee kaksi sähköpostia:'),
          list(
            'Ilmoitus yritykselle: nimi, sähköpostiosoite, puhelinnumero (jos annettu), aihe, lomakkeen kieli, viesti ja lähetyksen tunniste. Kun vastaamme ilmoitukseen, vastaus lähtee lomakkeeseen annettuun sähköpostiosoitteeseen.',
            'Vahvistus sinulle: nimesi, valitsemasi aihe ja kopio viestistäsi. Vahvistus lähetetään lomakkeeseen annettuun sähköpostiosoitteeseen.',
          ),
        ],
      },
      {
        id: 'transfers',
        heading: 'Tietojen siirto EU:n ja ETA:n ulkopuolelle',
        blocks: [
          p(
            'Palveluntarjoajamme voivat käsitellä tietoja myös EU:n ja ETA:n ulkopuolella. Netlify on yhdysvaltalainen yritys. Netlify Blobsiin tallennettavat väliaikaiset kopiot ja toimitustiedot säilytetään EU-alueella. Muiden palvelujen, myös Akismet-roskapostitarkistuksen, käsittelypaikkoja ja tietojen siirtoihin sovellettavia suojatoimia tarkistetaan vielä, ja päivitämme selosteen, kun ne on vahvistettu.',
          ),
        ],
      },
      {
        id: 'retention',
        heading: 'Säilytysaika',
        blocks: [
          p('Säilytys toimii tällä hetkellä näin:'),
          list(
            'Väliaikainen kopio lähetyksestä (Netlify Blobs) poistetaan automaattisesti, kun molemmat sähköpostit on lähetetty, yleensä muutamassa sekunnissa. Jos lähettäminen epäonnistuu, sitä yritetään uudelleen, ja kopio poistetaan, kun uudelleenyritykset päättyvät, tavallisesti viimeistään noin kolmen vuorokauden kuluttua.',
            'Sähköpostien toimitustiedot (Netlify Blobs) poistetaan automaattisesti, kun ne ovat yli 30 päivää vanhoja eikä lähetyksestä ole enää väliaikaista kopiota. Ne eivät sisällä nimeäsi, yhteystietojasi eikä viestiäsi.',
            'Lomakelähetyksiä (Netlify Forms) ei poisteta automaattisesti. Niiden avulla hoidetaan myös yhteydenotot, joiden sähköposti ei mennyt perille.',
            'Netlify Formsiin tallennettujen lähetysten ja yrityksen sähköpostiin tulleiden ilmoitusten säilytysajasta ei ole vielä päätetty.',
            'Brevo säilyttää lähetettyjä sähköposteja koskevia tietoja omien käytäntöjensä mukaisesti. Niiden säilytysasetuksia tarkistetaan vielä.',
          ),
          p(
            'Päivitämme selosteen, kun säilytysajat on päätetty. Voit pyytää tietojesi poistamista milloin tahansa.',
          ),
        ],
      },
      {
        id: 'cookies',
        heading: 'Evästeet ja selaimen tallennustila',
        blocks: [
          p(
            'Sivusto tallentaa selaimeesi vain kielivalintasi, ja vain jos olet itse vaihtanut kieltä sivuston kielivalinnalla:',
          ),
          list(
            'Eväste nf_lang tallentaa valitsemasi kielen (fi tai en). Sen avulla sivuston pääosoite ohjaa sinut valitsemallesi kielelle. Eväste on voimassa vuoden, ja voimassaolo alkaa alusta aina, kun vaihdat kieltä.',
            'Selaimen paikallinen tallennustila (localStorage, avain rokzy.language) tallentaa saman kielivalinnan. Tieto säilyy selaimessasi, kunnes poistat sen.',
          ),
          p(
            'Kielivalinta ei sisällä muita tietoja sinusta. Sivusto ei käytä evästeitä seurantaan eikä markkinointiin. Voit poistaa evästeen ja tallennetut tiedot selaimesi asetuksista.',
          ),
        ],
      },
      {
        id: 'rights',
        heading: 'Oikeutesi',
        blocks: [
          p('Sinulla on oikeus:'),
          list(
            'saada tietää, käsittelemmekö tietojasi, ja saada pääsy niihin',
            'pyytää virheellisten tietojen oikaisemista',
            'pyytää tietojesi poistamista, kun siihen on peruste',
            'pyytää käsittelyn rajoittamista',
            'vastustaa oikeutettuun etuumme perustuvaa käsittelyä',
            'saada antamasi tiedot siirretyksi toiselle, kun siihen on peruste.',
          ),
          p(
            'Voit esittää pyynnön yhteydenottolomakkeella, kuten Rekisterinpitäjä-kohdassa kerrotaan. Voimme tarvittaessa pyytää lisätietoja henkilöllisyytesi varmistamiseksi.',
          ),
          p(
            'Jos katsot, että tietojesi käsittely rikkoo tietosuojasäännöksiä, voit tehdä valituksen tietosuojavaltuutetun toimistolle (tietosuoja.fi).',
          ),
        ],
      },
      {
        id: 'security',
        heading: 'Tietoturva',
        blocks: [
          list(
            'Sivusto käyttää salattua HTTPS-yhteyttä.',
            'Lomakkeen tiedot tarkistetaan myös palvelimella, ja roskapostia torjutaan suodatuksella ja piilokentällä.',
            'Sähköpostipalvelun käyttöavain säilytetään sivuston ylläpitopalvelun asetuksissa, ei sivuston koodissa.',
            'Sovelluksen lokeihin ei tallenneta nimiä, yhteystietoja eikä viestien sisältöä.',
          ),
        ],
      },
      {
        id: 'changes',
        heading: 'Muutokset',
        blocks: [
          p(
            'Päivitämme tätä selostetta, kun tietojen käsittely muuttuu tai puuttuvat tiedot on vahvistettu.',
          ),
        ],
      },
    ],
    updated: 'Päivitetty 31.12.2026',
  },
  en: {
    subtitle: 'Privacy notice',
    intro:
      'This notice explains how we process your personal data when you contact us through the website’s contact form, and what the site stores in your browser.',
    sections: [
      {
        id: 'controller',
        heading: 'Controller',
        blocks: [
          p('ROKZY EVENTS OY (a Finnish limited company, osakeyhtiö)'),
          p('Website: www.rokzyevents.com'),
          p(
            'You can send privacy questions and requests, including requests to exercise the rights described below, through the website’s contact form. The form is the easiest way to reach us, but it is not the only way to make a request.',
          ),
          { type: 'link', page: 'contact', text: 'Go to the contact form' },
        ],
      },
      {
        id: 'data',
        heading: 'Data we process',
        blocks: [
          p('When you send the contact form, we process:'),
          list(
            'your name',
            'your email address',
            'your phone number, if you give it (optional)',
            'the subject you choose',
            'your message',
            'the site language (Finnish or English) in which the form was sent.',
          ),
          p('We need your name, email address, subject and message to reply to you.'),
          p(
            'According to Netlify’s own documentation, all form submissions are checked for spam using the Akismet service, and submissions identified as spam are kept in a separate list. We have not yet verified what data is sent to Akismet for this check or where it is processed. Netlify may also process other technical data related to the submission.',
          ),
          p(
            'As on any website, the server processes technically necessary data, such as your IP address and browser details, to deliver the pages.',
          ),
        ],
      },
      {
        id: 'purposes',
        heading: 'Purposes',
        blocks: [
          p('We use the data to:'),
          list(
            'handle and respond to enquiries',
            'handle booking and service requests',
            'communicate with customers',
            'prevent spam and operate the contact form, for example to send the automatic confirmation email.',
          ),
          p(
            'We do not use the data for marketing or profiling, and we make no automated decisions based on it.',
          ),
        ],
      },
      {
        id: 'legal-basis',
        heading: 'Legal basis',
        blocks: [
          p('The processing is not based on consent. It is based on:'),
          list(
            'our legitimate interest in responding to enquiries sent to us, communicating with customers, preventing spam and keeping the form working',
            'for enquiries about bookings and services, also steps taken at your request before entering into a contract, or the performance of a contract.',
          ),
        ],
      },
      {
        id: 'recipients',
        heading: 'Recipients and service providers',
        blocks: [
          p(
            'ROKZY EVENTS OY is the controller for enquiries. We use the following service providers, which process the data when providing their services to us:',
          ),
          list(
            'Netlify hosts the site. Netlify Forms receives and stores form submissions, Netlify Functions processes submissions and handles sending the emails, and Netlify Blobs keeps a temporary copy of a submission so emails can be retried, as well as email delivery-status records.',
            'Brevo sends the two emails described below and receives the data they contain.',
            'Our company email provider receives notifications of new enquiries.',
          ),
          p('Each form submission sends two emails:'),
          list(
            'Notification to the company: name, email address, phone number (if given), subject, form language, message and a submission reference. When we reply to the notification, the reply goes to the email address entered in the form.',
            'Confirmation to you: your name, the subject you chose and a copy of your message. It is sent to the email address entered in the form.',
          ),
        ],
      },
      {
        id: 'transfers',
        heading: 'Transfers outside the EU/EEA',
        blocks: [
          p(
            'Our service providers may also process data outside the EU/EEA. Netlify is a US company. The temporary copies and delivery records stored in Netlify Blobs are kept in an EU region. The processing locations of the other services, including the Akismet spam check, and the safeguards that apply to transfers are still being confirmed, and we will update this notice once they are.',
          ),
        ],
      },
      {
        id: 'retention',
        heading: 'Retention',
        blocks: [
          p('Data is currently kept as follows:'),
          list(
            'The temporary copy of a submission (Netlify Blobs) is deleted automatically once both emails have been sent, normally within seconds. If sending fails, it is retried, and the copy is deleted when the retries end, normally within about three days at most.',
            'Email delivery-status records (Netlify Blobs) are deleted automatically once they are more than 30 days old and no temporary copy of the submission remains. They do not contain your name, contact details or message.',
            'Form submissions (Netlify Forms) are not deleted automatically. They are also used to follow up enquiries whose email was not delivered.',
            'A retention period for submissions stored in Netlify Forms and for notifications in the company mailbox has not been decided yet.',
            'Brevo keeps data about sent emails according to its own practices. Its retention settings are still being checked.',
          ),
          p(
            'We will update this notice once retention periods have been decided. You can ask us to delete your data at any time.',
          ),
        ],
      },
      {
        id: 'cookies',
        heading: 'Cookies and browser storage',
        blocks: [
          p(
            'The site stores only your language choice in your browser, and only if you have switched language with the site’s language switcher:',
          ),
          list(
            'The nf_lang cookie stores the language you chose (fi or en), so the site’s main address takes you to that language. It lasts one year, renewed each time you switch language.',
            'Your browser’s local storage (localStorage, key rokzy.language) stores the same choice. It stays in your browser until you clear it.',
          ),
          p(
            'The language choice contains no other information about you. The site does not use cookies for tracking or marketing. You can delete the cookie and stored data in your browser settings.',
          ),
        ],
      },
      {
        id: 'rights',
        heading: 'Your rights',
        blocks: [
          p('You have the right to:'),
          list(
            'know whether we process your data, and access it',
            'have inaccurate data corrected',
            'have your data erased, where applicable',
            'have the processing restricted',
            'object to processing based on our legitimate interest',
            'have the data you provided transferred to another party, where applicable.',
          ),
          p(
            'You can make a request through the contact form, as described under Controller. Where necessary, we may ask for information to verify your identity.',
          ),
          p(
            'If you believe that the processing of your data breaches data protection law, you can lodge a complaint with the Office of the Data Protection Ombudsman in Finland (tietosuoja.fi).',
          ),
        ],
      },
      {
        id: 'security',
        heading: 'Security',
        blocks: [
          list(
            'The site uses an encrypted HTTPS connection.',
            'Form data is also validated on the server, and spam is blocked by spam filtering and a hidden honeypot field.',
            'The email service’s API key is kept in the hosting settings, not in the site’s code.',
            'Application logs do not contain names, contact details or message contents.',
          ),
        ],
      },
      {
        id: 'changes',
        heading: 'Changes',
        blocks: [
          p(
            'We will update this notice when the processing changes or when missing details have been confirmed.',
          ),
        ],
      },
    ],
    updated: 'Last updated 31 December 2026',
  },
};
