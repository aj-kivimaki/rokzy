import { findBySlug, localize } from '../data/content';
import type { ContentItem, LocalizedContent } from '../data/types';
import { events } from '../features/events/data/events';
import { visibleEvents } from '../features/events/eventDates';
import { services } from '../features/services/data/services';
import type { CollectionKey, SlugTranslator } from './routeTable';

// Draft events are excluded, so the language switcher never links to them.
const collections: Record<CollectionKey, () => readonly ContentItem<LocalizedContent>[]> = {
  events: () => visibleEvents(events),
  services: () => services,
};

/** Equivalent slug in `to`, or `null` when the item is unknown or not translated. */
export const translateSlug: SlugTranslator = (collection, slug, from, to) => {
  const match = findBySlug(collections[collection](), from, slug);
  return (match && localize(match.item, to)?.text.slug) ?? null;
};
