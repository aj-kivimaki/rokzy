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
 * Live & Lauteet: the summary and facts restate the concept from the approved
 * requirements specification (Finnish wording is ours, pending client review).
 * The full description and the image are pending from the client and are marked as
 * placeholders, and both languages carry `contentStatus: 'placeholder'` (noindex, not in
 * the sitemap). Switch to `ready` once the client approves the copy. Do not add prices, availability, durations or other details here
 * until the client supplies them.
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
        contentStatus: 'placeholder',
        slug: 'live-ja-lauteet',
        name: 'Live & Lauteet',
        summary:
          'Yksityinen livemusiikkielämys, jossa yhdistyvät sauna, luonnon rauha ja akustinen livemusiikki.',
        description: [
          'Live & Lauteet on yksityinen livemusiikkielämys, jossa yhdistyvät sauna, luonnon rauha ja akustinen livemusiikki. Se järjestetään yksityisellä mökkialueella Joutsassa.',
          '[PAIKKAMERKKI] Palvelun tarkempi kuvaus odottaa asiakkaan hyväksymää tekstiä.',
        ],
        facts: [
          { label: 'Paikka', value: 'Yksityinen mökkialue, Joutsa' },
          { label: 'Sopii', value: 'Ystäväporukoille, työyhteisöille ja virkistyspäiviin' },
        ],
      },
      en: {
        contentStatus: 'placeholder',
        slug: 'live-and-lauteet',
        name: 'Live & Lauteet',
        summary:
          'A private live-music experience combining sauna, the tranquillity of nature and acoustic live music.',
        description: [
          'Live & Lauteet is a private live-music experience combining sauna, the tranquillity of nature and acoustic live music. It takes place at a private cabin area in Joutsa, Finland.',
          '[PLACEHOLDER] A fuller description of the service is pending from the client.',
        ],
        facts: [
          { label: 'Location', value: 'Private cabin area, Joutsa, Finland' },
          {
            label: 'Suitable for',
            value: 'Groups of friends, work communities and staff recreation days',
          },
        ],
      },
    },
  },
];
