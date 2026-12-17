import type { Language } from '../i18n/languages';
import { getPageMeta } from './pageMeta';

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/**
 * `sitemap.xml` for the given page paths. Only indexable pages are listed (placeholder
 * pages, drafts, 404s and untranslated items never are), each once, at its canonical
 * URL, with `xhtml:link` alternates identical to the page's hreflang tags.
 */
export function buildSitemap(paths: readonly string[], siteUrl: string): string {
  const seen = new Set<string>();
  const entries: string[] = [];

  for (const path of paths) {
    const language = path.split('/')[1] as Language;
    const meta = getPageMeta(path, language, siteUrl);
    if (!meta.indexable || !meta.canonical || seen.has(meta.canonical)) continue;
    seen.add(meta.canonical);

    const alternates = meta.alternates.map(
      (alternate) =>
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(alternate.hrefLang)}" href="${escapeXml(alternate.href)}" />`,
    );
    entries.push(
      ['  <url>', `    <loc>${escapeXml(meta.canonical)}</loc>`, ...alternates, '  </url>'].join(
        '\n',
      ),
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

/** Allows everything (noindex is handled per page) and points to the sitemap. */
export function buildRobotsTxt(siteUrl: string): string {
  return ['User-agent: *', 'Allow: /', '', `Sitemap: ${siteUrl}/sitemap.xml`, ''].join('\n');
}
