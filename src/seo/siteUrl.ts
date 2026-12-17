/**
 * Absolute origin of the site, used for canonical URLs, hreflang, Open Graph and the
 * sitemap. The production domain is not hard-coded anywhere: it is resolved at build
 * time (see `vite.config.ts`) from, in order:
 *
 * 1. `SITE_URL`: explicit override, e.g. to pin the canonical domain.
 * 2. `URL`: set automatically by Netlify for every build. It is the site's main address:
 *    the `*.netlify.app` subdomain, or the custom primary domain once one is configured.
 *    Deploy Previews also get the production `URL`, so their canonicals point to
 *    production (and Netlify sends `X-Robots-Tag: noindex` for previews).
 * 3. Local fallback for development and tests. Refused for Netlify production builds.
 *
 * This module is imported by `vite.config.ts` (Node), so it must not use browser APIs.
 */
export const LOCAL_SITE_URL = 'http://localhost:4173';

export interface SiteUrlEnv {
  SITE_URL?: string;
  URL?: string;
  CONTEXT?: string;
}

export type SiteUrlSource = 'SITE_URL' | 'URL' | 'local-fallback';

/** `https://example.com/` → `https://example.com`. Throws for anything but a bare http(s) origin. */
export function normalizeSiteUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error(`Site URL "${value}" is not a valid absolute URL.`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`Site URL "${value}" must use http or https.`);
  }
  if ((url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) {
    throw new Error(`Site URL "${value}" must be an origin without a path, query or hash.`);
  }
  if (url.username || url.password) {
    throw new Error(`Site URL "${value}" must not contain credentials.`);
  }
  return url.origin;
}

export function resolveSiteUrl(env: SiteUrlEnv): { url: string; source: SiteUrlSource } {
  if (env.SITE_URL?.trim()) return { url: normalizeSiteUrl(env.SITE_URL), source: 'SITE_URL' };
  if (env.URL?.trim()) return { url: normalizeSiteUrl(env.URL), source: 'URL' };
  if (env.CONTEXT === 'production') {
    throw new Error('Neither SITE_URL nor URL is set for a Netlify production build.');
  }
  return { url: LOCAL_SITE_URL, source: 'local-fallback' };
}
