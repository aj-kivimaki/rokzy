import { DEFAULT_OG_IMAGE } from '../brand/logoAssets';
import { findBySlug } from '../data/content';
import type { ContentImage } from '../data/types';
import enCommon from '../i18n/locales/en/common.json';
import fiCommon from '../i18n/locales/fi/common.json';
import { SUPPORTED_LANGUAGES, type Language } from '../i18n/languages';
import {
  detailPathFor,
  getAlternatePath,
  parsePath,
  pathFor,
  type CollectionKey,
  type PageKey,
} from '../routes/routeTable';
import { collectionItems, translateSlug } from '../routes/slugTranslation';
import { SITE_NAME, SITE_URL } from './config';
import { PAGE_METADATA } from './pageMetadata';

const LOCALES = { fi: fiCommon, en: enCommon } as const;

/** Open Graph locale per site language. */
export const OG_LOCALES: Record<Language, string> = { fi: 'fi_FI', en: 'en_GB' };

export interface AlternateLink {
  /** `fi`, `en` or `x-default`. */
  hrefLang: string;
  href: string;
}

export interface PageMeta {
  kind: 'page' | 'detail' | 'notFound' | 'root';
  language: Language;
  /** Full document title, including the site name. */
  title: string;
  description?: string;
  /** `false` → `<meta name="robots" content="noindex">`, no canonical, no hreflang. */
  indexable: boolean;
  /** Absolute canonical URL. Only for indexable pages. */
  canonical?: string;
  /** hreflang links. Only when at least two indexable language versions exist. */
  alternates: AlternateLink[];
  og: {
    type: 'website';
    title: string;
    description?: string;
    url?: string;
    locale: string;
    /** `og:locale:alternate`: locales of the other indexable language versions (as hreflang). */
    localeAlternates: string[];
    image?: OgImage;
  };
}

export interface OgImage {
  /** Absolute URL. */
  url: string;
  alt?: string;
  /** Pixel size and MIME type, when known (always for the default logo image). */
  width?: number;
  height?: number;
  type?: string;
}

/**
 * The logo emblem as the Open Graph image for pages without an image of their own.
 * Language-neutral (no tagline), so it suits both Finnish and English pages.
 */
export function defaultOgImage(language: Language, siteUrl: string = SITE_URL): OgImage {
  return {
    url: `${siteUrl}${DEFAULT_OG_IMAGE.path}`,
    alt: LOCALES[language].brand.logoAlt,
    width: DEFAULT_OG_IMAGE.width,
    height: DEFAULT_OG_IMAGE.height,
    type: DEFAULT_OG_IMAGE.type,
  };
}

/**
 * Social sharing title of the home pages (and the root shell): the brand slogan, which
 * is Finnish in both language versions, per the client. Their description is the
 * page's meta description.
 */
export function homeShareTitle(language: Language): string {
  return LOCALES[language].brand.slogan;
}

/** Open Graph locales of the other language versions listed in `alternates`. */
function ogLocaleAlternates(language: Language, alternates: AlternateLink[]): string[] {
  return SUPPORTED_LANGUAGES.filter(
    (other) => other !== language && alternates.some((link) => link.hrefLang === other),
  ).map((other) => OG_LOCALES[other]);
}

/** What a pathname resolves to, independent of how it is presented. */
type ResolvedPage =
  | { kind: 'page'; language: Language; page: PageKey }
  | {
      kind: 'detail';
      language: Language;
      collection: CollectionKey;
      slug: string;
      name: string;
      tagline?: string;
      summary: string;
      image?: ContentImage;
      indexable: boolean;
    }
  | { kind: 'notFound' };

function resolvePage(pathname: string): ResolvedPage {
  const match = parsePath(pathname);
  if (!match) return { kind: 'notFound' };
  if (match.page !== 'detail') return { kind: 'page', language: match.language, page: match.page };

  const entry = findBySlug(collectionItems[match.collection](), match.language, match.slug);
  if (!entry) return { kind: 'notFound' };
  return {
    kind: 'detail',
    language: match.language,
    collection: match.collection,
    slug: entry.text.slug,
    name: entry.text.name,
    tagline: entry.text.tagline,
    summary: entry.text.summary,
    image: entry.item.image,
    indexable: (entry.text.contentStatus ?? 'ready') === 'ready',
  };
}

function canonicalPathOf(page: Exclude<ResolvedPage, { kind: 'notFound' }>): string {
  return page.kind === 'page'
    ? pathFor(page.language, page.page)
    : detailPathFor(page.language, page.collection, page.slug);
}

function isIndexable(page: ResolvedPage): boolean {
  if (page.kind === 'notFound') return false;
  if (page.kind === 'detail') return page.indexable;
  return PAGE_METADATA[page.page][page.language].contentStatus === 'ready';
}

const withSiteName = (title: string | null) => (title ? `${title} | ${SITE_NAME}` : SITE_NAME);

/**
 * Indexable language versions of the same page, keyed by language. Uses the same
 * equivalence as the language switcher, so hreflang never points to a page that does
 * not exist (or is not indexable) in the other language.
 */
function indexableVersions(canonicalPath: string): Map<Language, string> {
  const versions = new Map<Language, string>();
  for (const language of SUPPORTED_LANGUAGES) {
    const path = getAlternatePath(canonicalPath, language, translateSlug);
    if (path && isIndexable(resolvePage(path))) versions.set(language, path);
  }
  return versions;
}

function alternatesFor(canonicalPath: string, siteUrl: string, isHome: boolean): AlternateLink[] {
  const versions = indexableVersions(canonicalPath);
  if (versions.size < 2) return [];
  const links: AlternateLink[] = [...versions].map(([language, path]) => ({
    hrefLang: language,
    href: `${siteUrl}${path}`,
  }));
  // `/` chooses the language itself (saved preference → browser language → Finnish).
  if (isHome) links.push({ hrefLang: 'x-default', href: `${siteUrl}/` });
  return links;
}

/**
 * Metadata for any pathname the app can render. `fallbackLanguage` is used only for
 * 404s outside `/fi` and `/en`, whose language is detected in the browser.
 */
export function getPageMeta(
  pathname: string,
  fallbackLanguage: Language,
  siteUrl: string = SITE_URL,
): PageMeta {
  const page = resolvePage(pathname);

  if (page.kind === 'notFound') {
    const language = languageOfPath(pathname) ?? fallbackLanguage;
    const title = withSiteName(LOCALES[language].notFound.title);
    return {
      kind: 'notFound',
      language,
      title,
      indexable: false,
      alternates: [],
      og: {
        type: 'website',
        title,
        locale: OG_LOCALES[language],
        localeAlternates: [],
        image: defaultOgImage(language, siteUrl),
      },
    };
  }

  const { language } = page;
  const indexable = isIndexable(page);
  const canonicalPath = canonicalPathOf(page);
  const canonical = indexable ? `${siteUrl}${canonicalPath}` : undefined;

  let title: string;
  let description: string;
  let image: OgImage = defaultOgImage(language, siteUrl);
  const isHome = page.kind === 'page' && page.page === 'home';
  if (page.kind === 'page') {
    const metadata = PAGE_METADATA[page.page][language];
    title = withSiteName(metadata.title);
    description = metadata.description;
  } else {
    title = withSiteName(page.tagline ? `${page.name} – ${page.tagline}` : page.name);
    description = page.summary;
    if (page.image) {
      image = { url: `${siteUrl}${page.image.src}`, alt: page.image.alt[language] };
    }
  }

  const alternates = indexable ? alternatesFor(canonicalPath, siteUrl, isHome) : [];
  // Home pages are shared with the brand slogan; other pages with their own title.
  const shareTitle = isHome ? homeShareTitle(language) : title;

  return {
    kind: page.kind,
    language,
    title,
    description,
    indexable,
    canonical,
    alternates,
    og: {
      type: 'website',
      title: shareTitle,
      description,
      url: canonical,
      locale: OG_LOCALES[language],
      localeAlternates: ogLocaleAlternates(language, alternates),
      image,
    },
  };
}

/** Language prefix of an unknown path such as `/en/nope/deeper`, if any. */
function languageOfPath(pathname: string): Language | undefined {
  const first = pathname.split('/').filter(Boolean)[0];
  return SUPPORTED_LANGUAGES.find((language) => language === first);
}

/**
 * Metadata for the root shell (`/`), which only redirects to `/fi` or `/en` in the
 * browser. It is not canonical for anything; it carries the home pages' hreflang
 * cluster (including `x-default`) so search engines can relate it to them.
 */
export function getRootMeta(siteUrl: string = SITE_URL): PageMeta {
  const home = getPageMeta(pathFor('fi', 'home'), 'fi', siteUrl);
  return {
    kind: 'root',
    language: 'fi',
    title: SITE_NAME,
    description: home.description,
    indexable: true,
    alternates: home.alternates,
    // Shared like the Finnish home page it most often redirects to, but without
    // og:url: the root is not canonical for anything.
    og: { ...home.og, url: undefined },
  };
}
