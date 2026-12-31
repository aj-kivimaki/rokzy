import { describe, expect, it } from 'vitest';
import { applyHeadTags, PAGE_META_ATTRIBUTE, renderHeadTags } from './headTags';
import type { PageMeta } from './pageMeta';

const indexable: PageMeta = {
  kind: 'page',
  language: 'en',
  title: 'Events & more | ROKZY EVENTS',
  description: 'Say "hello" <now>',
  indexable: true,
  canonical: 'https://example.test/en/events',
  alternates: [
    { hrefLang: 'fi', href: 'https://example.test/fi/tapahtumat' },
    { hrefLang: 'en', href: 'https://example.test/en/events' },
  ],
  og: {
    type: 'website',
    title: 'Events & more | ROKZY EVENTS',
    description: 'Say "hello" <now>',
    url: 'https://example.test/en/events',
    locale: 'en_GB',
    localeAlternates: ['fi_FI'],
    image: { url: 'https://example.test/images/a.webp', alt: 'A' },
  },
};

const noindex: PageMeta = {
  kind: 'notFound',
  language: 'fi',
  title: 'Sivua ei löytynyt | ROKZY EVENTS',
  indexable: false,
  alternates: [],
  og: {
    type: 'website',
    title: 'Sivua ei löytynyt | ROKZY EVENTS',
    locale: 'fi_FI',
    localeAlternates: [],
  },
};

describe('renderHeadTags', () => {
  it('renders title, description, canonical, hreflang and Open Graph with escaping', () => {
    const html = renderHeadTags(indexable);
    expect(html).toContain('<title>Events &amp; more | ROKZY EVENTS</title>');
    expect(html).toContain(
      `<meta ${PAGE_META_ATTRIBUTE} name="description" content="Say &quot;hello&quot; &lt;now&gt;" />`,
    );
    expect(html).toContain(
      '<link data-page-meta rel="canonical" href="https://example.test/en/events" />',
    );
    expect(html).toContain(
      '<link data-page-meta rel="alternate" hreflang="fi" href="https://example.test/fi/tapahtumat" />',
    );
    expect(html).toContain('property="og:image" content="https://example.test/images/a.webp"');
    expect(html).toContain('property="og:locale" content="en_GB"');
    expect(html).not.toContain('robots');
  });

  it('renders Open Graph image dimensions and type when known', () => {
    const html = renderHeadTags({
      ...indexable,
      og: {
        ...indexable.og,
        image: {
          url: 'https://example.test/logos/og.jpg',
          alt: 'Logo',
          width: 1200,
          height: 630,
          type: 'image/jpeg',
        },
      },
    });
    expect(html).toContain('property="og:image" content="https://example.test/logos/og.jpg"');
    expect(html).toContain('property="og:image:alt" content="Logo"');
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('property="og:image:type" content="image/jpeg"');
    // Content images have no known dimensions; nothing is guessed.
    expect(renderHeadTags(indexable)).not.toMatch(/og:image:(width|height|type)/);
  });

  it('renders og:locale:alternate and an X large image card from the Open Graph values', () => {
    const html = renderHeadTags(indexable);
    expect(html).toContain('property="og:locale:alternate" content="fi_FI"');
    expect(html).toContain(
      '<meta data-page-meta name="twitter:card" content="summary_large_image" />',
    );
    expect(html).toContain('name="twitter:title" content="Events &amp; more | ROKZY EVENTS"');
    expect(html).toContain(
      'name="twitter:description" content="Say &quot;hello&quot; &lt;now&gt;"',
    );
    expect(html).toContain('name="twitter:image" content="https://example.test/images/a.webp"');
    expect(html).toContain('name="twitter:image:alt" content="A"');
    // Each tag once, so crawlers never see conflicting values.
    expect(html.match(/property="og:title"/g)).toHaveLength(1);
    expect(html.match(/name="twitter:card"/g)).toHaveLength(1);
  });

  it('renders noindex pages without canonical, hreflang or description', () => {
    const html = renderHeadTags(noindex);
    expect(html).toContain('<meta data-page-meta name="robots" content="noindex" />');
    expect(html).not.toMatch(/canonical|hreflang|name="description"|og:url|og:locale:alternate/);
    // No image → no large image card.
    expect(html).not.toContain('twitter:card');
  });
});

describe('applyHeadTags', () => {
  it('replaces managed tags, leaves other head content alone and is idempotent', () => {
    const untouched = document.createElement('meta');
    untouched.setAttribute('name', 'theme-color');
    document.head.append(untouched);

    applyHeadTags(indexable);
    applyHeadTags(indexable);
    expect(document.title).toBe(indexable.title);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="alternate"]')).toHaveLength(2);

    applyHeadTags(noindex);
    expect(document.title).toBe(noindex.title);
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.head.querySelector('link[rel="alternate"]')).toBeNull();
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    );
    expect(document.head.contains(untouched)).toBe(true);
    untouched.remove();
  });
});
