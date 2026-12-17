import { isLanguage, type Language } from '../i18n/languages';

/**
 * Single source of truth for localised URL segments. The router, navigation and
 * language switcher all derive paths from this table, so equivalence between
 * Finnish and English pages is a lookup rather than string manipulation.
 */
export const PAGE_SEGMENTS = {
  home: { fi: '', en: '' },
  events: { fi: 'tapahtumat', en: 'events' },
  services: { fi: 'palvelut', en: 'services' },
  company: { fi: 'yritys', en: 'company' },
  contact: { fi: 'yhteydenotto', en: 'contact' },
  privacy: { fi: 'tietosuoja', en: 'privacy' },
} as const satisfies Record<string, Record<Language, string>>;

export type PageKey = keyof typeof PAGE_SEGMENTS;

/** Pages that have `/:slug` detail children. */
export type CollectionKey = Extract<PageKey, 'events' | 'services'>;

export const COLLECTION_KEYS: readonly CollectionKey[] = ['events', 'services'];

export type RouteMatch =
  | { language: Language; page: PageKey }
  | { language: Language; page: 'detail'; collection: CollectionKey; slug: string };

export function pathFor(language: Language, page: PageKey): string {
  const segment = PAGE_SEGMENTS[page][language];
  return segment ? `/${language}/${segment}` : `/${language}`;
}

export function detailPathFor(language: Language, collection: CollectionKey, slug: string): string {
  return `${pathFor(language, collection)}/${encodeURIComponent(slug)}`;
}

function findPageBySegment(language: Language, segment: string): PageKey | undefined {
  return (Object.keys(PAGE_SEGMENTS) as PageKey[]).find(
    (key) => key !== 'home' && PAGE_SEGMENTS[key][language] === segment,
  );
}

/** Parses a pathname into a known route, or `null` for anything the app would render as 404. */
export function parsePath(pathname: string): RouteMatch | null {
  const parts = pathname.split('/').filter(Boolean);
  const [lang, segment, slug, ...rest] = parts;
  if (!isLanguage(lang) || rest.length > 0) return null;
  if (segment === undefined) return { language: lang, page: 'home' };

  const page = findPageBySegment(lang, segment);
  if (!page) return null;
  if (slug === undefined) return { language: lang, page };

  const collection = COLLECTION_KEYS.find((key) => key === page);
  if (!collection) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    return null;
  }
  return { language: lang, page: 'detail', collection, slug: decoded };
}

export type SlugTranslator = (
  collection: CollectionKey,
  slug: string,
  from: Language,
  to: Language,
) => string | null;

/**
 * Returns the equivalent path in `target`, or `null` when no equivalent exists
 * (unknown route, or a detail item without a counterpart in the target language).
 * Callers fall back to the target language's home page.
 */
export function getAlternatePath(
  pathname: string,
  target: Language,
  translateSlug: SlugTranslator,
): string | null {
  const match = parsePath(pathname);
  if (!match) return null;
  if (match.page !== 'detail') return pathFor(target, match.page);

  const slug = translateSlug(match.collection, match.slug, match.language, target);
  return slug === null ? null : detailPathFor(target, match.collection, slug);
}

export function getLanguageSwitchPath(
  pathname: string,
  target: Language,
  translateSlug: SlugTranslator,
): string {
  return getAlternatePath(pathname, target, translateSlug) ?? pathFor(target, 'home');
}
