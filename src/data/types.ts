import type { Language } from '../i18n/languages';

/** A value supplied separately for each site language. */
export type Localized<T> = Record<Language, T>;

/**
 * A value that may be missing for some languages. Used for content items that might
 * not be translated: an item without a block for a language does not exist in that
 * language (its URL is a 404, and the language switcher falls back to the home page).
 */
export type Translations<T> = Partial<Localized<T>>;

export interface ContentImage {
  /** Path under /public, e.g. `/images/events/example.webp`. */
  src: string;
  /** Required for every language the item is published in (enforced by `validateContent`). */
  alt: Translations<string>;
  /** CSS object-position for per-image cropping of 16:9 frames, e.g. `50% 30%`. */
  objectPosition?: string;
}

/**
 * Whether a page's content is final. Drives indexing: a `placeholder` page is rendered
 * but gets `noindex` and is left out of the sitemap. Set it to `ready` (or remove it)
 * once the client has approved the copy and assets; the page then becomes indexable.
 */
export type ContentStatus = 'ready' | 'placeholder';

/** Per-language text shared by every content type. */
export interface LocalizedContent {
  /**
   * Default `ready`. Mark `placeholder` while copy is still pending. A pending image
   * alone does not: it renders as a marked placeholder frame on an indexable page.
   */
  contentStatus?: ContentStatus;
  /** URL slug: lowercase letters, digits and hyphens. May be identical in both languages. */
  slug: string;
  name: string;
  /**
   * Optional subtitle shown under the name on cards and the detail page, and appended
   * to the name in the page title ("Name – Tagline | ROKZY EVENTS").
   */
  tagline?: string;
  /** Short description for cards and as the detail page lead when there is no description. */
  summary: string;
  /** Full description, one string per paragraph. */
  description?: readonly string[];
}

export interface ContentItem<T extends LocalizedContent = LocalizedContent> {
  /** Stable, language-independent identifier. */
  id: string;
  content: Translations<T>;
  /** Main image. While a client image is pending, a marked placeholder frame is rendered. */
  image?: ContentImage;
  gallery?: readonly ContentImage[];
}

export interface ExternalLink {
  label: string;
  url: string;
}

/** A labelled piece of supporting information, rendered as a description list. */
export interface ContentFact {
  label: string;
  value: string;
}
