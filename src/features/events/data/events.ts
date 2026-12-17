import type { ContentItem, Localized } from '../../../data/types';

export interface EventItem extends ContentItem {
  /** ISO date (YYYY-MM-DD) used for upcoming/past classification. */
  date: string;
  /** Short introductory text for the January teaser page. */
  teaser: Localized<string>;
}

/**
 * Event content. Intentionally empty: the first event's name, image, date and
 * teaser copy are pending from the client (see README "Open items").
 * Do not add invented events here.
 */
export const events: readonly EventItem[] = [];
