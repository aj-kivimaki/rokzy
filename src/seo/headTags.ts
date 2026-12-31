import { SITE_NAME } from './config';
import type { PageMeta } from './pageMeta';

/**
 * Head tags derived from `PageMeta`. The same list is rendered to HTML by the prerender
 * and applied to the live document on client-side navigation, so both always agree.
 * Every managed element carries `data-page-meta`; anything without it is left alone.
 */
export const PAGE_META_ATTRIBUTE = 'data-page-meta';

export interface HeadTag {
  tag: 'meta' | 'link';
  attributes: Record<string, string>;
}

export function headTagsFor(meta: PageMeta): HeadTag[] {
  const tags: HeadTag[] = [];
  const metaName = (name: string, content: string | undefined) => {
    if (content) tags.push({ tag: 'meta', attributes: { name, content } });
  };
  const property = (name: string, content: string | undefined) => {
    if (content) tags.push({ tag: 'meta', attributes: { property: name, content } });
  };

  metaName('description', meta.description);
  if (!meta.indexable) metaName('robots', 'noindex');
  if (meta.canonical)
    tags.push({ tag: 'link', attributes: { rel: 'canonical', href: meta.canonical } });
  for (const alternate of meta.alternates) {
    tags.push({
      tag: 'link',
      attributes: { rel: 'alternate', hreflang: alternate.hrefLang, href: alternate.href },
    });
  }

  property('og:type', meta.og.type);
  property('og:site_name', SITE_NAME);
  property('og:title', meta.og.title);
  property('og:description', meta.og.description);
  property('og:url', meta.og.url);
  property('og:locale', meta.og.locale);
  for (const locale of meta.og.localeAlternates) property('og:locale:alternate', locale);
  property('og:image', meta.og.image?.url);
  property('og:image:alt', meta.og.image?.alt);
  property('og:image:width', meta.og.image?.width?.toString());
  property('og:image:height', meta.og.image?.height?.toString());
  property('og:image:type', meta.og.image?.type);

  // X (Twitter) cards. X falls back to Open Graph for most fields, but these are set
  // explicitly from the same values so the large image card is always used.
  if (meta.og.image) metaName('twitter:card', 'summary_large_image');
  metaName('twitter:title', meta.og.title);
  metaName('twitter:description', meta.og.description);
  metaName('twitter:image', meta.og.image?.url);
  metaName('twitter:image:alt', meta.og.image?.alt);
  return tags;
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `<title>` plus all managed tags, one per line, for the prerendered `<head>`. */
export function renderHeadTags(meta: PageMeta): string {
  const lines = [`<title>${escapeHtml(meta.title)}</title>`];
  for (const { tag, attributes } of headTagsFor(meta)) {
    const attrs = Object.entries(attributes)
      .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
      .join(' ');
    lines.push(`<${tag} ${PAGE_META_ATTRIBUTE} ${attrs} />`);
  }
  return lines.join('\n    ');
}

/** Replaces the managed head tags and the title in a live document. Idempotent. */
export function applyHeadTags(meta: PageMeta, doc: Document = document): void {
  doc.title = meta.title;
  doc.head.querySelectorAll(`[${PAGE_META_ATTRIBUTE}]`).forEach((element) => element.remove());
  for (const { tag, attributes } of headTagsFor(meta)) {
    const element = doc.createElement(tag);
    element.setAttribute(PAGE_META_ATTRIBUTE, '');
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    doc.head.append(element);
  }
}
