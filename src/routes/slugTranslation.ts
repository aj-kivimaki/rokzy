import { events } from '../features/events/data/events';
import { services } from '../features/services/data/services';
import type { ContentItem } from '../data/types';
import type { Language } from '../i18n/languages';
import type { CollectionKey, SlugTranslator } from './routeTable';

const collections: Record<CollectionKey, readonly ContentItem[]> = { events, services };

export function findBySlug<T extends ContentItem>(
  items: readonly T[],
  language: Language,
  slug: string | undefined,
): T | undefined {
  return slug === undefined ? undefined : items.find((item) => item.slug[language] === slug);
}

export const translateSlug: SlugTranslator = (collection, slug, from, to) =>
  findBySlug(collections[collection], from, slug)?.slug[to] ?? null;
