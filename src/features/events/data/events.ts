import type { ContentItem, ExternalLink, LocalizedContent } from '../../../data/types';

export interface EventContent extends LocalizedContent {
  /** Venue and/or town as shown to visitors, e.g. "Joutsa". */
  location: string;
  links?: readonly ExternalLink[];
}

export interface EventItem extends ContentItem<EventContent> {
  /**
   * Calendar date in Finnish time, `YYYY-MM-DD`. Drives upcoming/past classification:
   * an event stays "upcoming" for the whole of its date.
   */
  date: string;
  /** Optional start time in Finnish time, `HH:MM` (24-hour). */
  time?: string;
  /** Drafts are hidden everywhere (listing, detail URL, language switcher). Default: published. */
  status?: 'published' | 'draft';
}

/**
 * Event content. Intentionally empty: the first event's name, image, date and
 * teaser copy are pending from the client (see README "Open items").
 * Do not add invented events here.
 *
 * Example entry (shape only):
 *   {
 *     id: 'example-2027',
 *     date: '2027-03-06',
 *     time: '19:00',
 *     image: { src: '/images/events/example.webp', alt: { fi: '…', en: '…' } },
 *     content: {
 *       fi: { slug: 'esimerkki', name: '…', summary: '…', location: 'Joutsa' },
 *       en: { slug: 'example', name: '…', summary: '…', location: 'Joutsa' },
 *     },
 *   }
 */
export const events: readonly EventItem[] = [];
