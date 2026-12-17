import type { Language } from '../i18n/languages';

/** A value supplied separately for each site language. */
export type Localized<T> = Record<Language, T>;

export interface ContentImage {
  /** Path under /public, e.g. `/images/events/example.webp`. */
  src: string;
  alt: Localized<string>;
  /** CSS object-position for per-image cropping of 16:9 cards, e.g. `50% 30%`. */
  objectPosition?: string;
}

export interface ContentItem {
  /** URL slug per language. May be identical in both languages. */
  slug: Localized<string>;
  name: Localized<string>;
  image: ContentImage;
}
