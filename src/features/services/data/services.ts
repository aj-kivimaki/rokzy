import type { ContentFact, ContentItem, LocalizedContent, Translations } from '../../../data/types';
import type { ContactSubjectId } from '../../contact/data/contactSubjects';

export interface ServiceContent extends LocalizedContent {
  /** Optional supporting information shown on the detail page (e.g. location, suitable for). */
  facts?: readonly ContentFact[];
}

/** Call to action linking to the contact page with a subject preselected. */
export interface ServiceCta {
  label: Translations<string>;
  contactSubject: ContactSubjectId;
}

export interface ServiceItem extends ContentItem<ServiceContent> {
  /** Client-defined display order, ascending. Must be unique. */
  order: number;
  cta?: ServiceCta;
}

/**
 * Service content, displayed in `order` (not alphabetically).
 *
 * Live & Lauteet: name, tagline, summary and description are the client-approved copy
 * (Finnish is the source; English is our translation of it). The facts restate that
 * copy. The image is still pending from the client and renders as a marked placeholder
 * frame; that alone does not keep the page out of search results.
 * Do not add prices, availability, durations or other details here until the client
 * supplies them.
 */
export const services: readonly ServiceItem[] = [
  {
    id: 'live-lauteet',
    order: 1,
    cta: {
      label: { fi: 'Tiedustele ja varaa', en: 'Enquire and book' },
      contactSubject: 'live-lauteet',
    },
    content: {
      fi: {
        slug: 'live-ja-lauteet',
        name: 'Live & Lauteet',
        tagline: 'Yksityinen live-musiikkielämys, joka tuntuu',
        summary:
          'Live & Lauteet on ainutlaatuinen elämys, jossa yhdistyvät sauna, luonnonrauha ja akustinen live-musiikki.',
        description: [
          'Live & Lauteet on ainutlaatuinen elämys, jossa yhdistyvät sauna, luonnonrauha ja akustinen live-musiikki. Palvelu toteutetaan yksityisellä mökkialueella Joutsassa. Kokonaisuus sopii esimerkiksi ystäväporukoille, työyhteisöille ja virkistyspäiviin.',
          'Lisätietoja ja varaukset sähköpostitse.',
        ],
        facts: [
          { label: 'Paikka', value: 'Yksityinen mökkialue, Joutsa' },
          { label: 'Sopii', value: 'Ystäväporukoille, työyhteisöille ja virkistyspäiviin' },
        ],
      },
      en: {
        slug: 'live-and-lauteet',
        name: 'Live & Lauteet',
        tagline: 'A private live music experience that moves you',
        summary:
          'Live & Lauteet is a unique experience combining a traditional Finnish sauna, the tranquillity of nature and acoustic live music.',
        description: [
          'Live & Lauteet is a unique experience combining a traditional Finnish sauna, the tranquillity of nature and acoustic live music. The service takes place at a private cottage venue in Joutsa, Finland. It is suitable for groups of friends, workplace teams and corporate recreation days.',
          'For further information and bookings, please contact us by email.',
        ],
        facts: [
          { label: 'Location', value: 'Private cottage venue in Joutsa, Finland' },
          {
            label: 'Suitable for',
            value: 'Groups of friends, workplace teams and corporate recreation days',
          },
        ],
      },
    },
  },
];
