// @vitest-environment node
import { describe, expect, it } from 'vitest';
import rootLanguageRedirect, {
  acceptLanguage,
  config,
  cookieLanguage,
} from './edge-functions/root-language-redirect.ts';

/**
 * The root edge function, in isolation. (Kept outside netlify/edge-functions/, where every
 * file would be bundled as an edge function.) scripts/serve-dist.mjs runs the same module
 * for the e2e tests; Netlify's CDN behaviour can only be checked on a Deploy Preview.
 */
function redirect(path: string, headers: Record<string, string> = {}, method = 'GET') {
  const response = rootLanguageRedirect(
    new Request(`https://example.test${path}`, { headers, method }),
  );
  if (!response) throw new Error(`${method} ${path} was passed through`);
  return {
    status: response.status,
    location: response.headers.get('location'),
    cacheControl: response.headers.get('cache-control'),
    cdnCacheControl: response.headers.get('netlify-cdn-cache-control'),
  };
}

const EN = 'en-GB,en;q=0.9';
const FI = 'fi-FI,fi;q=0.9';

describe('root language edge function', () => {
  it('matches exactly / and /index.html, with no method list (Netlify rejects HEAD there)', () => {
    expect(config).toEqual({ path: ['/', '/index.html'] });
  });

  it('redirects GET and HEAD, and passes other methods through unchanged', () => {
    expect(redirect('/', {}, 'HEAD')).toMatchObject({ status: 302, location: '/fi' });
    for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
      expect(
        rootLanguageRedirect(new Request('https://example.test/', { method })),
      ).toBeUndefined();
    }
  });

  it.each(['/', '/index.html'])('%s: a valid nf_lang cookie wins', (path) => {
    expect(redirect(path, { cookie: 'nf_lang=fi', 'accept-language': EN }).location).toBe('/fi');
    expect(redirect(path, { cookie: 'a=1; nf_lang=en', 'accept-language': FI }).location).toBe(
      '/en',
    );
  });

  it.each(['nf_lang=', 'nf_lang=de', 'nf_lang=EN', 'nf_lang=en-GB', 'nf_lang="en"'])(
    'ignores the cookie %s and falls back to Accept-Language',
    (cookie) => {
      expect(redirect('/', { cookie, 'accept-language': EN }).location).toBe('/en');
      expect(redirect('/', { cookie, 'accept-language': FI }).location).toBe('/fi');
      expect(redirect('/', { cookie }).location).toBe('/fi');
    },
  );

  it.each([
    [EN, '/en'],
    ['en', '/en'],
    ['EN-us', '/en'],
    [FI, '/fi'],
    ['sv-SE,en;q=0.8', '/fi'],
    ['de', '/fi'],
    ['*', '/fi'],
    ['', '/fi'],
  ])('Accept-Language %j → %s', (header, location) => {
    expect(redirect('/', { 'accept-language': header }).location).toBe(location);
    expect(redirect('/index.html', { 'accept-language': header }).location).toBe(location);
  });

  it('defaults to /fi with no cookie and no Accept-Language', () => {
    expect(redirect('/').location).toBe('/fi');
  });

  it('keeps the query string', () => {
    expect(redirect('/?utm_source=x&a=1', { 'accept-language': EN }).location).toBe(
      '/en?utm_source=x&a=1',
    );
    expect(redirect('/index.html?a=1').location).toBe('/fi?a=1');
  });

  it('is a temporary redirect that no browser, shared cache or CDN may store', () => {
    expect(redirect('/')).toMatchObject({
      status: 302,
      cacheControl: 'private, no-store',
      cdnCacheControl: 'no-store',
    });
  });
});

describe('header parsing', () => {
  it('reads only an exact nf_lang cookie', () => {
    expect(cookieLanguage('x_nf_lang=en')).toBeNull();
    expect(cookieLanguage(' nf_lang = en ')).toBe('en');
    expect(cookieLanguage(null)).toBeNull();
  });

  it('uses only the first Accept-Language entry', () => {
    expect(acceptLanguage('sv, en')).toBeNull();
    expect(acceptLanguage('en;q=0.5, fi')).toBe('en');
    expect(acceptLanguage(null)).toBeNull();
  });
});
