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
 * The home page copy is approved by the project owner. Every other description is a
 * draft marked `pending-approval`: they restate facts from the requirements
 * specification only and make no new claims.
 */
export const PAGE_METADATA: Record<PageKey, Localized<StaticPageMetadata>> = {
  home: {
    // Approved by the project owner, together with the sharing title (the slogan,
    // `brand.slogan`; see `homeShareTitle` in pageMeta.ts). The description is the
    // company's idea, as on the company page, and is also used for social sharing
    // (og:description, twitter:description).
    fi: {
      contentStatus: 'ready',
      copyStatus: 'approved',
      title: null,
      description:
        'ROKZY EVENTS rakentuu ajatukselle luoda omaperäisiä ja merkityksellisiä tapahtumia – sellaisia, jotka tuovat ihmisiä yhteen ja herättävät tunteita.',
    },
    en: {
      // The slogan is Finnish on both language versions, per the client.
      contentStatus: 'ready',
      copyStatus: 'approved',
      title: null,
      description:
        'ROKZY EVENTS is built around the idea of creating original and meaningful events – events that bring people together and evoke emotions.',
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
    // The privacy notice is published, but stays noindex until the company approves it
    // after review: see docs/Privacy_Contact_Form_Review.md, section D.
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
