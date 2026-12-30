import type { Localized } from '../../../data/types';
import type { PageKey } from '../../../routes/routeTable';

/**
 * Privacy notice copy (Finnish and English), published to visitors. It states the
 * company information and practices the company has confirmed and the behaviour
 * verified in the implementation. Provider details that rest only on published
 * documentation, or are not verified, use qualified wording ("according to…", "may");
 * the open questions themselves stay in docs/Privacy_Contact_Form_Review.md (sections
 * A–D) and are never shown to visitors. Do not add a postal address, a fixed retention
 * period, or a GDPR role for the Live & Lauteet service provider until the company
 * confirms them. Keep both languages identical in structure and meaning, and update
 * `updated` whenever the wording changes.
 */

export type PrivacyBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: readonly string[] }
  /** A paragraph holding one internal link to a site page in the notice's language. */
  | { type: 'link'; page: PageKey; text: string }
  /** A paragraph with a label followed by a `mailto:` link to `address`. */
  | { type: 'email'; label: string; address: string };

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

/** Confirmed by the company as the email channel for privacy questions and requests. */
export const PRIVACY_CONTACT_EMAIL = 'rokzyevents@gmail.com';

const p = (text: string): PrivacyBlock => ({ type: 'paragraph', text });
const list = (...items: string[]): PrivacyBlock => ({ type: 'list', items });
const email = (label: string): PrivacyBlock => ({
  type: 'email',
  label,
  address: PRIVACY_CONTACT_EMAIL,
});

export const PRIVACY_NOTICE: Localized<PrivacyNotice> = {
  fi: {
    subtitle: 'Tietosuojaseloste',
    intro:
      'Tässä selosteessa kerromme, miten käsittelemme henkilötietojasi, kun otat meihin yhteyttä verkkosivuston yhteydenottolomakkeella tai sähköpostitse ja kun käsittelemme varauksia ja asiakassuhteita. Kerromme myös, mitä sivusto tallentaa selaimeesi.',
    sections: [
      {
        id: 'controller',
        heading: 'Rekisterinpitäjä',
        blocks: [
          p('ROKZY EVENTS OY (osakeyhtiö)'),
          p('Y-tunnus: 3659458-4'),
          p('Kotipaikka: Joutsa'),
          p('Verkkosivusto: www.rokzyevents.com'),
          p(
            'Tietosuojaa koskevat kysymykset ja pyynnöt, myös alla kuvattuja oikeuksiasi koskevat pyynnöt, voit lähettää ensisijaisesti verkkosivuston yhteydenottolomakkeella. Voit lähettää ne myös sähköpostitse.',
          ),
          { type: 'link', page: 'contact', text: 'Siirry yhteydenottolomakkeeseen' },
          email('Sähköposti:'),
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
            'Jos lähetät meille sähköpostia, käsittelemme viestissä antamiasi tietoja. Jos yhteydenottosi johtaa varaukseen, käsittelemme lisäksi tietoja, joita tarvitaan palvelun järjestämiseen, asiakassuhteen hoitamiseen ja laskutukseen.',
          ),
          p(
            'Netlifyn oman dokumentaation mukaan kaikki lomakelähetykset tarkistetaan roskapostin varalta Akismet-palvelulla, ja roskapostiksi tunnistetut lähetykset tallennetaan erilliseen listaan. Tarkistusta varten Akismetille voidaan välittää lähetyksen tietoja. Netlify voi lisäksi käsitellä muita lähetykseen liittyviä teknisiä tietoja.',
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
            'yleisiin kysymyksiin ja yritysten yhteydenottoihin vastaamiseen',
            'asiakasviestintään',
            'palvelu- ja varauspyyntöjen käsittelyyn ja saatavuuden tarkistamiseen',
            'palvelujen järjestämiseen ja toteuttamiseen',
            'asiakassuhteen hoitamiseen ja sopimuksen täyttämiseen',
            'yhteydenottolomakkeen suojaamiseen roskapostilta ja väärinkäytöltä.',
          ),
          p(
            'Lomakkeen lähettämisen jälkeen saat automaattisen vahvistusviestin. Se on osa yhteydenottosi käsittelyä eikä markkinointia.',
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
          p('Käsittely ei perustu suostumukseen. Käsittelemme tietoja kahdella perusteella:'),
          list(
            'Oikeutettu etumme: meillä on perusteltu tarve vastata meille lähetettyihin yleisiin kysymyksiin ja yritysten yhteydenottoihin, hoitaa asiakasviestintää sekä suojata yhteydenottolomaketta roskapostilta ja väärinkäytöltä. Voit vastustaa tähän perustuvaa käsittelyä (katso Oikeutesi).',
            'Sopimus ja sitä edeltävät toimenpiteet: kun kysyt palveluistamme tai haluat tehdä varauksen, käsittelemme tietoja pyynnöstäsi, jotta voimme tarkistaa saatavuuden ja sopia palvelusta kanssasi. Kun palvelusta on sovittu, käsittelemme tietoja palvelun järjestämiseksi ja toteuttamiseksi sekä asiakassuhteen hoitamiseksi ja sopimuksen täyttämiseksi. Ilman näitä tietoja emme voi käsitellä varaustasi.',
          ),
        ],
      },
      {
        id: 'recipients',
        heading: 'Vastaanottajat ja palveluntarjoajat',
        blocks: [
          p(
            'Yhteydenotoista vastaa rekisterinpitäjänä ROKZY EVENTS OY. Käytämme seuraavia palveluntarjoajia:',
          ),
          list(
            'Netlify ylläpitää sivustoa. Netlify Forms vastaanottaa ja tallentaa lomakelähetykset, Netlify Functions käsittelee lähetykset ja sähköpostien lähettämisen, ja Netlify Blobs säilyttää väliaikaisen kopion lähetyksestä sähköpostien uudelleenlähetystä varten sekä tiedot sähköpostien toimitustilasta.',
            'Akismet tarkistaa lomakelähetykset roskapostin varalta osana Netlifyn roskapostisuodatusta, kuten Mitä tietoja käsittelemme -kohdassa kerrotaan.',
            'Brevo lähettää alla kuvatut kaksi sähköpostia ja saa niihin sisältyvät tiedot. Emme käytä Brevoa markkinointiin, uutiskirjeisiin emmekä asiakasrekisterin tai yhteystietolistojen ylläpitoon.',
            'Googlen Gmail-sähköpostipalvelu (osoite rokzyevents@gmail.com) vastaanottaa ilmoitukset uusista yhteydenotoista ja meille suoraan lähetetyt sähköpostit, ja hoidamme sen kautta yhteydenpidon kanssasi.',
          ),
          p('Jokaisesta lähetetystä lomakkeesta lähtee kaksi sähköpostia:'),
          list(
            'Ilmoitus yritykselle: nimi, sähköpostiosoite, puhelinnumero (jos annettu), aihe, lomakkeen kieli, viesti ja lähetyksen tunniste. Kun vastaamme ilmoitukseen, vastaus lähtee lomakkeeseen annettuun sähköpostiosoitteeseen.',
            'Vahvistus sinulle: nimesi, valitsemasi aihe ja kopio viestistäsi. Vahvistus lähetetään lomakkeeseen annettuun sähköpostiosoitteeseen.',
          ),
          p(
            'Live & Lauteet -palvelun varauksia koskevia tietoja annetaan lisäksi palvelun toteuttajalle, kuten seuraavassa kohdassa kerrotaan.',
          ),
        ],
      },
      {
        id: 'live-lauteet',
        heading: 'Live & Lauteet -palvelun varaukset',
        blocks: [
          p(
            'ROKZY EVENTS OY myy Live & Lauteet -palvelun ja vastaa asiakassopimuksesta ja laskutuksesta. Palvelun toteuttaa toinen henkilö, joka omistaa palvelussa käytettävän mökin ja on palvelun live-esiintyjä. Hän ei ole ROKZY EVENTS OY:n omistaja, vaan hänellä on yrityksen kanssa liiketoiminta- ja laskutussuhde.',
          ),
          p(
            'Kun lähetät Live & Lauteet -palvelua koskevan varauskyselyn, tietoja jaetaan vaiheittain:',
          ),
          list(
            'Saatavuuden tarkistamiseksi kerromme palvelun toteuttajalle aluksi vain toivomasi päivän ja ajan sekä niihin liittyvät tarpeelliset lisätiedot. Hän tarkistaa, ovatko mökki ja live-esiintyminen käytettävissä.',
            'Jos palvelu voidaan toteuttaa, annamme hänelle tarvittaessa myös yhteystietojasi palvelun järjestämistä varten. Annamme vain ne tiedot, joita järjestelyt edellyttävät.',
            'Emme välitä alkuperäistä yhteydenottoviestiäsi automaattisesti kokonaisuudessaan.',
          ),
          p(
            'Saat meiltä palvelun toteuttajan puhelinnumeron ja hänen liiketoiminnassaan ja esiintymisissään käyttämänsä sähköpostiosoitteen. Voit halutessasi olla yhteydessä suoraan häneen tai jatkaa asiointia kanssamme. ROKZY EVENTS OY vastaa joka tapauksessa palvelun myynnistä ja laskutuksesta.',
          ),
        ],
      },
      {
        id: 'transfers',
        heading: 'Tietojen siirto EU:n ja ETA:n ulkopuolelle',
        blocks: [
          p('Osa tiedoista käsitellään EU:n ja ETA:n ulkopuolella:'),
          list(
            'Netlify on yhdysvaltalainen yritys. Netlify Functions -funktiot, jotka käsittelevät lomakelähetykset ja lähettävät sähköpostit, toimivat Yhdysvalloissa (Ohio). Lomakkeen tiedot siis käsitellään Yhdysvalloissa.',
            'Netlify Blobsiin tallennettavat väliaikaiset kopiot ja toimitustiedot säilytetään EU:ssa (Frankfurt, Saksa).',
            'Netlify Formsiin tallennettuja lomakelähetyksiä voidaan säilyttää ja käsitellä myös EU:n ja ETA:n ulkopuolella.',
            'Akismet-roskapostitarkistuksessa tietoja voidaan käsitellä EU:n ja ETA:n ulkopuolella.',
            'Brevon julkaiseman dokumentaation mukaan sen palvelu toimii EU:ssa sijaitsevalla infrastruktuurilla.',
            'Google voi käsitellä Gmail-palvelun tietoja myös EU:n ja ETA:n ulkopuolella.',
          ),
          p(
            'Voit pyytää meiltä lisätietoja tietojen siirroista ja niihin sovellettavista suojatoimista Rekisterinpitäjä-kohdassa kerrotulla tavalla.',
          ),
        ],
      },
      {
        id: 'retention',
        heading: 'Säilytysaika',
        blocks: [
          p('Emme säilytä tietoja pidempään kuin on tarpeen. Noudatamme seuraavia periaatteita:'),
          list(
            'Tavallisia yhteydenottoja säilytetään niin kauan kuin ne ovat tarpeen yhteydenoton käsittelyn tai liiketoimintamme perusteltujen tarpeiden kannalta.',
            'Käymme tallennetut sähköpostit läpi säännöllisesti, tavoitteena kerran vuodessa. Läpikäynti tehdään käsin.',
            'Poistamme tai anonymisoimme tiedot, joita ei enää tarvita.',
            'Varauksiin ja asiakassuhteisiin liittyviä tietoja voidaan joutua säilyttämään pidempään, jos siihen on perusteltu sopimukseen, lakiin tai liiketoimintaan liittyvä syy.',
          ),
          p(
            'Sivuston tekninen toteutus ja palveluntarjoajat säilyttävät tietoja tällä hetkellä näin:',
          ),
          list(
            'Väliaikainen kopio lähetyksestä (Netlify Blobs) poistetaan automaattisesti, kun molemmat sähköpostit on lähetetty, yleensä muutamassa sekunnissa. Jos lähettäminen epäonnistuu, sitä yritetään uudelleen, ja kopio poistetaan, kun uudelleenyritykset päättyvät, tavallisesti viimeistään noin kolmen vuorokauden kuluttua.',
            'Sähköpostien toimitustiedot (Netlify Blobs) poistetaan automaattisesti, kun ne ovat yli 30 päivää vanhoja eikä lähetyksestä ole enää väliaikaista kopiota. Ne eivät sisällä nimeäsi, yhteystietojasi eikä viestiäsi.',
            'Sivuston nykyinen koodi ei poista Netlify Formsiin tallennettuja lomakelähetyksiä automaattisesti. Niiden avulla hoidetaan myös yhteydenotot, joiden sähköposti ei mennyt perille.',
            'Brevo säilyttää lähetettyjä sähköposteja koskevia tietoja omien käytäntöjensä mukaisesti.',
          ),
          p(
            'Voit pyytää tietojesi poistamista. Käsittelemme poistopyynnöt tietosuoja-asetuksen mukaisesti. Jos laki velvoittaa meitä säilyttämään joitakin tietoja, poistopyyntö ei kumoa tätä velvollisuutta.',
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
          p(
            'Sivustolla ei ole käytössä kävijäanalytiikkaa (myöskään Netlify Web Analyticsia), markkinointipikseleitä eikä kolmansien osapuolten analytiikkaskriptejä.',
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
            'Voit esittää pyynnön yhteydenottolomakkeella tai sähköpostitse, kuten Rekisterinpitäjä-kohdassa kerrotaan. Voimme tarvittaessa pyytää lisätietoja henkilöllisyytesi varmistamiseksi.',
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
            'Päivitämme tätä selostetta, kun tietojen käsittely tai käyttämämme palveluntarjoajat muuttuvat. Päivityspäivä näkyy selosteen lopussa.',
          ),
        ],
      },
    ],
    updated: 'Päivitetty 31.12.2026',
  },
  en: {
    subtitle: 'Privacy notice',
    intro:
      'This notice explains how we process your personal data when you contact us through the website’s contact form or by email, and when we handle bookings and customer relationships. It also explains what the site stores in your browser.',
    sections: [
      {
        id: 'controller',
        heading: 'Controller',
        blocks: [
          p('ROKZY EVENTS OY (a Finnish limited company, osakeyhtiö)'),
          p('Business ID: 3659458-4'),
          p('Domicile: Joutsa, Finland'),
          p('Website: www.rokzyevents.com'),
          p(
            'You can send privacy questions and requests, including requests to exercise the rights described below, preferably through the website’s contact form. You can also send them by email.',
          ),
          { type: 'link', page: 'contact', text: 'Go to the contact form' },
          email('Email:'),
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
            'If you email us, we process the information you include in your email. If your enquiry leads to a booking, we also process the information needed to arrange the service, manage the customer relationship and invoice you.',
          ),
          p(
            'According to Netlify’s own documentation, all form submissions are checked for spam using the Akismet service, and submissions identified as spam are kept in a separate list. Data from the submission may be sent to Akismet for this check. Netlify may also process other technical data related to the submission.',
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
            'respond to general enquiries and business enquiries',
            'communicate with customers',
            'handle service and booking enquiries and check availability',
            'arrange and provide our services',
            'manage the customer relationship and fulfil the contract',
            'protect the contact form against spam and abuse.',
          ),
          p(
            'After you send the form, you receive an automatic confirmation email. It is part of handling your enquiry, not marketing.',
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
          p('The processing is not based on consent. We process the data on two bases:'),
          list(
            'Our legitimate interests: we have a justified need to respond to general enquiries and business enquiries sent to us, to communicate with customers, and to protect the contact form against spam and abuse. You can object to processing on this basis (see Your rights).',
            'Contract and steps before a contract: when you ask about our services or want to make a booking, we process the data at your request so that we can check availability and agree the service with you. Once a service has been agreed, we process the data to arrange and provide the service, manage the customer relationship and fulfil the contract. Without this data we cannot handle your booking.',
          ),
        ],
      },
      {
        id: 'recipients',
        heading: 'Recipients and service providers',
        blocks: [
          p(
            'ROKZY EVENTS OY is the controller for enquiries. We use the following service providers:',
          ),
          list(
            'Netlify hosts the site. Netlify Forms receives and stores form submissions, Netlify Functions processes submissions and handles sending the emails, and Netlify Blobs keeps a temporary copy of a submission so emails can be retried, as well as email delivery-status records.',
            'Akismet checks form submissions for spam as part of Netlify’s spam filtering, as described under Data we process.',
            'Brevo sends the two emails described below and receives the data they contain. We do not use Brevo for marketing, newsletters or maintaining customer or contact lists.',
            'Google’s Gmail email service (address rokzyevents@gmail.com) receives notifications of new enquiries and emails sent to us directly, and we use it to communicate with you.',
          ),
          p('Each form submission sends two emails:'),
          list(
            'Notification to the company: name, email address, phone number (if given), subject, form language, message and a submission reference. When we reply to the notification, the reply goes to the email address entered in the form.',
            'Confirmation to you: your name, the subject you chose and a copy of your message. It is sent to the email address entered in the form.',
          ),
          p(
            'Information about Live & Lauteet bookings is also shared with the person who provides the service, as described in the next section.',
          ),
        ],
      },
      {
        id: 'live-lauteet',
        heading: 'Live & Lauteet bookings',
        blocks: [
          p(
            'ROKZY EVENTS OY sells the Live & Lauteet service and is responsible for the customer contract and invoicing. The service itself is provided by another person, who owns the cottage used for the service and is its live performer. This person is not an owner of ROKZY EVENTS OY; they have a business and invoicing relationship with the company.',
          ),
          p(
            'When you send a booking enquiry about Live & Lauteet, information is shared in stages:',
          ),
          list(
            'To check availability, we first share only the date and time you requested and any relevant additional details with the service provider. They check whether the cottage and the live performance are available.',
            'If the service can be provided, we may also share your contact details with them where needed to arrange the service. We share only what the arrangements require.',
            'We do not automatically forward your original enquiry in full.',
          ),
          p(
            'We give you the service provider’s phone number and the email address they use for their business and performances. You can contact them directly if you wish, or continue dealing with us. In either case, ROKZY EVENTS OY remains responsible for selling and invoicing the service.',
          ),
        ],
      },
      {
        id: 'transfers',
        heading: 'Transfers outside the EU/EEA',
        blocks: [
          p('Some of the data is processed outside the EU/EEA:'),
          list(
            'Netlify is a US company. The Netlify Functions that process form submissions and send the emails run in the United States (Ohio). Form data is therefore processed in the United States.',
            'The temporary copies and delivery records stored in Netlify Blobs are kept in the EU (Frankfurt, Germany).',
            'Form submissions stored in Netlify Forms may also be stored and processed outside the EU/EEA.',
            'Data may be processed outside the EU/EEA for the Akismet spam check.',
            'According to Brevo’s published documentation, its service runs on EU-based infrastructure.',
            'Google may also process Gmail data outside the EU/EEA.',
          ),
          p(
            'You can ask us for more information about these transfers and the safeguards that apply to them, as described under Controller.',
          ),
        ],
      },
      {
        id: 'retention',
        heading: 'Retention',
        blocks: [
          p('We do not keep data longer than necessary. We follow these principles:'),
          list(
            'Ordinary enquiries are kept for as long as they are relevant to handling the enquiry or to our legitimate business needs.',
            'We review stored emails regularly, with the aim of doing so once a year. The review is done manually.',
            'We delete or anonymise data that is no longer needed.',
            'Booking and customer relationship information may need to be kept longer where there is a justified contractual, legal or business reason.',
          ),
          p('The site’s technical setup and our service providers currently keep data as follows:'),
          list(
            'The temporary copy of a submission (Netlify Blobs) is deleted automatically once both emails have been sent, normally within seconds. If sending fails, it is retried, and the copy is deleted when the retries end, normally within about three days at most.',
            'Email delivery-status records (Netlify Blobs) are deleted automatically once they are more than 30 days old and no temporary copy of the submission remains. They do not contain your name, contact details or message.',
            'The site’s current code does not delete form submissions stored in Netlify Forms automatically. They are also used to follow up enquiries whose email was not delivered.',
            'Brevo keeps data about sent emails according to its own practices.',
          ),
          p(
            'You can ask us to delete your data. We handle deletion requests in accordance with the GDPR. Where the law requires us to keep certain data, a deletion request does not override that obligation.',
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
          p(
            'The site does not use visitor analytics (including Netlify Web Analytics), marketing pixels or third-party analytics scripts.',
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
            'object to processing based on our legitimate interests',
            'have the data you provided transferred to another party, where applicable.',
          ),
          p(
            'You can make a request through the contact form or by email, as described under Controller. Where necessary, we may ask for information to verify your identity.',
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
            'We will update this notice when the processing or the service providers we use change. The date of the latest update is shown at the end of the notice.',
          ),
        ],
      },
    ],
    updated: 'Last updated 31 December 2026',
  },
};
