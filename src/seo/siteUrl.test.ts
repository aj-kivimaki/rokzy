import { describe, expect, it } from 'vitest';
import { LOCAL_SITE_URL, normalizeSiteUrl, resolveSiteUrl } from './siteUrl';

describe('resolveSiteUrl', () => {
  it('prefers SITE_URL, then Netlify URL, then the local fallback', () => {
    expect(resolveSiteUrl({ SITE_URL: 'https://a.example/', URL: 'https://b.example' })).toEqual({
      url: 'https://a.example',
      source: 'SITE_URL',
    });
    expect(resolveSiteUrl({ URL: 'https://site.netlify.app' })).toEqual({
      url: 'https://site.netlify.app',
      source: 'URL',
    });
    expect(resolveSiteUrl({})).toEqual({ url: LOCAL_SITE_URL, source: 'local-fallback' });
    expect(resolveSiteUrl({ SITE_URL: '  ', URL: '' }).source).toBe('local-fallback');
  });

  it('refuses the local fallback in a Netlify production build', () => {
    expect(() => resolveSiteUrl({ CONTEXT: 'production' })).toThrow(/SITE_URL nor URL/);
    expect(resolveSiteUrl({ CONTEXT: 'deploy-preview' }).source).toBe('local-fallback');
  });
});

describe('normalizeSiteUrl', () => {
  it('returns a bare origin', () => {
    expect(normalizeSiteUrl('https://example.com/')).toBe('https://example.com');
    expect(normalizeSiteUrl('HTTPS://Example.COM')).toBe('https://example.com');
  });

  it.each([
    'example.com',
    'ftp://example.com',
    'https://example.com/fi',
    'https://example.com/?a=1',
    'https://example.com/#x',
    'https://user:pw@example.com',
  ])('rejects %s', (value) => {
    expect(() => normalizeSiteUrl(value)).toThrow();
  });
});
