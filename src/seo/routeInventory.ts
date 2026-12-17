import { localizeAll } from '../data/content';
import { SUPPORTED_LANGUAGES, type Language } from '../i18n/languages';
import {
  COLLECTION_KEYS,
  detailPathFor,
  PAGE_SEGMENTS,
  pathFor,
  type PageKey,
} from '../routes/routeTable';
import { collectionItems } from '../routes/slugTranslation';

/**
 * Every page that exists, in both languages: the static pages plus one detail page per
 * visible (non-draft) event and service in each language it is translated into. This
 * is what the prerender writes to disk. Indexability is decided separately
 * (`getPageMeta`), so placeholder pages are prerendered but marked `noindex`.
 *
 * Built from the content data at build time: adding an event or service and
 * redeploying is enough for it to be prerendered and, if ready, listed in the sitemap.
 */
export function listPagePaths(): string[] {
  const paths: string[] = [];
  for (const language of SUPPORTED_LANGUAGES) {
    for (const page of Object.keys(PAGE_SEGMENTS) as PageKey[]) {
      paths.push(pathFor(language, page));
    }
    for (const collection of COLLECTION_KEYS) {
      for (const { text } of localizeAll(collectionItems[collection](), language)) {
        paths.push(detailPathFor(language, collection, text.slug));
      }
    }
  }
  return paths;
}

/**
 * Paths rendered to produce the localised 404 pages. They match no page, so the
 * router's `/:lang/*` catch-all renders the branded 404 in that language.
 */
export const NOT_FOUND_RENDER_PATHS: Record<Language, string> = {
  fi: '/fi/__not-found__',
  en: '/en/__not-found__',
};

/**
 * Output file for a page path, in the layout Netlify serves without redirects
 * ("Pretty URLs", on by default): `/fi/tapahtumat` → `fi/tapahtumat.html`, served at
 * `/fi/tapahtumat` (200); `/fi/tapahtumat/` is 301-redirected to it. A
 * `fi/tapahtumat/index.html` layout would instead 301 every canonical URL to a
 * trailing-slash variant.
 */
export function outputFileFor(path: string): string {
  const trimmed = path.replace(/^\/+|\/+$/g, '');
  if (!trimmed) return 'index.html';
  return `${decodeURIComponent(trimmed)}.html`;
}
