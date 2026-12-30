import type { ContentStatus, Localized } from '../data/types';
import type { PageKey } from '../routes/routeTable';

/**
 * `pending-approval`: drafted by the developers from the approved requirements
 * specification (sections 1, 3.3 and 3.4). Not final client copy. Change to `approved`
 * once the client has reviewed the wording.
 */
export type CopyStatus = 'pending-approval' | 'approved';

export interface StaticPageMetadata {
  /**
   * Whether the page's visible content is final. `placeholder` → `noindex`, no
   * canonical or hreflang, and not in the sitemap. Switch to `ready` when the pending
   * content (see the comment on each page) has been supplied and approved.
   */
  contentStatus: ContentStatus;
  /** Approval state of `title` and `description` below. */
  copyStatus: CopyStatus;
  /** Page title without the site name; `null` uses the site name alone (home). */
  title: string | null;
  description: string;
}

/**
 * Central metadata for the static pages, per language. Detail pages (events and
 * services) take their title, description and status from their content data instead.
 *
 * Every description here is a draft and is marked `pending-approval`. They restate
 * facts from the requirements specification only; they make no new claims.
 */
export const PAGE_METADATA: Record<PageKey, Localized<StaticPageMetadata>> = {
  home: {
    fi: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: null,
      description:
        'ROKZY EVENTS on tapahtuma-alan yritys, joka kehittää omia tapahtumakonsepteja ja tuottaa tapahtumiin, elämyksiin ja tapahtumatuotantoon liittyviä palveluita.',
    },
    en: {
      // The slogan is Finnish on both language versions, per the client.
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: null,
      description:
        'ROKZY EVENTS is an event-industry company that develops its own event concepts and produces services related to events, experiences and event production.',
    },
  },
  events: {
    fi: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Tapahtumat',
      description: 'ROKZY EVENTSin tulevat ja menneet tapahtumat.',
    },
    en: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Events',
      description: 'Upcoming and past events by ROKZY EVENTS.',
    },
  },
  services: {
    fi: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Palvelut',
      description: 'ROKZY EVENTSin palvelut ja tapahtumakonseptit.',
    },
    en: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Services',
      description: 'Services and event concepts by ROKZY EVENTS.',
    },
  },
  company: {
    // Client-approved copy. The founder portrait is still pending; that alone does not
    // keep the page out of search results.
    fi: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Yritys',
      description: 'Tietoa ROKZY EVENTSistä ja sen perustajasta Reetta Karppisesta.',
    },
    en: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Company',
      description: 'About ROKZY EVENTS and its founder, Reetta Karppinen.',
    },
  },
  contact: {
    // The short privacy note under the form is final. The subject list is the initial
    // one from the requirements specification (client confirms the final options).
    fi: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Yhteydenotto',
      description: 'Ota yhteyttä ROKZY EVENTSiin yhteydenottolomakkeella.',
    },
    en: {
      contentStatus: 'ready',
      copyStatus: 'pending-approval',
      title: 'Contact',
      description: 'Contact ROKZY EVENTS using the contact form.',
    },
  },
  privacy: {
    // The privacy notice is published, but stays noindex until the company has confirmed
    // the missing details (business ID, address, legal bases, retention): see
    // docs/Privacy_Contact_Form_Review.md, "Still requiring company confirmation".
    fi: {
      contentStatus: 'placeholder',
      copyStatus: 'pending-approval',
      title: 'Tietosuoja',
      description: 'ROKZY EVENTSin tietosuojaseloste.',
    },
    en: {
      contentStatus: 'placeholder',
      copyStatus: 'pending-approval',
      title: 'Privacy',
      description: 'Privacy notice of ROKZY EVENTS.',
    },
  },
};
