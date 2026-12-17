import { findBySlug, localize } from '../data/content';
import type { ContentItem, LocalizedContent } from '../data/types';
import { events } from '../features/events/data/events';
import { visibleEvents } from '../features/events/eventDates';
import { services } from '../features/services/data/services';
import type { CollectionKey, SlugTranslator } from './routeTable';

/**
 * Items that have pages, per collection. Draft events are excluded, so neither the
 * language switcher, the prerender nor the sitemap ever reaches them.
 */
export const collectionItems: Record<
  CollectionKey,
  () => readonly ContentItem<LocalizedContent>[]
> = {
  events: () => visibleEvents(events),
  services: () => services,
};

/** Equivalent slug in `to`, or `null` when the item is unknown or not translated. */
export const translateSlug: SlugTranslator = (collection, slug, from, to) => {
  const match = findBySlug(collectionItems[collection](), from, slug);
  return (match && localize(match.item, to)?.text.slug) ?? null;
};
