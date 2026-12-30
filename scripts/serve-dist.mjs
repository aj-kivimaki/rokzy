/**
 * Serves dist/ the way Netlify does for this site, so e2e tests see real status codes:
 *
 * - `GET`/`HEAD` `/` and `/index.html` → the root language edge function
 *   (netlify/edge-functions/root-language-redirect.ts), imported and run as is, so the
 *   302, its target and its headers are the production code's. Node ≥ 22.18 loads the
 *   `.ts` module natively. This server has no CDN: it cannot show how Netlify caches (or
 *   does not cache) the response; only a Deploy Preview can.
 * - `/fi/tapahtumat` → fi/tapahtumat.html (200). Existing files win over every other
 *   rule ("shadowing").
 * - Netlify Pretty URLs: `/x/` → 301 `/x` and `/x.html` → 301 `/x` when `x.html` exists;
 *   `/index` → 301 `/`.
 * - No match → the 404 rules from netlify.toml, with status 404:
 *   `/fi/*` → fi/404.html, `/en/*` → en/404.html, anything else → 404.html.
 * - `POST /fi` is accepted: the contact form's endpoint (CONTACT_FORM_ENDPOINT in
 *   src/features/contact/submitContactForm.ts). E2E tests intercept it anyway. Other
 *   POSTs get 405, so a stray submission to another path fails visibly.
 * - Text responses are gzipped, as on Netlify, so local Lighthouse runs are realistic.
 *
 * Usage: node scripts/serve-dist.mjs [--port 4173]. Test/preview only; not deployed.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { createGzip } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import rootLanguageRedirect, {
  config as rootLanguageConfig,
} from '../netlify/edge-functions/root-language-redirect.ts';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const portFlag = process.argv.indexOf('--port');
const port = Number(portFlag > -1 ? process.argv[portFlag + 1] : process.env.PORT || 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

/** Absolute path of an existing regular file inside dist, or null. */
async function fileAt(relative) {
  const target = path.join(dist, relative);
  if (target !== dist && !target.startsWith(dist + path.sep)) return null;
  try {
    return (await stat(target)).isFile() ? target : null;
  } catch {
    return null;
  }
}

const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.xml', '.txt', '.svg']);

/** Gzips text responses when the client accepts it, as Netlify's CDN does. */
function send(req, res, status, file) {
  const gzip =
    COMPRESSIBLE.has(path.extname(file)) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(status, {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    ...(gzip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file);
  (gzip ? stream.pipe(createGzip()) : stream).pipe(res);
}

function redirect(res, location) {
  res.writeHead(301, { Location: location });
  res.end();
}

/**
 * Runs the root edge function for a path its inline `config` matches, like Netlify.
 * Returns false when it passes the request on (`undefined`, e.g. for a POST).
 */
async function runRootEdgeFunction(req, res, url) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  const response = rootLanguageRedirect(new Request(url, { method: req.method, headers }));
  if (!response) return false;
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(req.method === 'HEAD' ? undefined : await response.text());
  return true;
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      pathname = url.pathname;
    }

    if (rootLanguageConfig.path.includes(url.pathname)) {
      if (await runRootEdgeFunction(req, res, url)) return;
    }

    if (req.method === 'POST' && pathname === '/fi') {
      req.resume();
      res.writeHead(200).end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }

    const bare = pathname.replace(/\/+$/, '');
    // Netlify Pretty URLs map index.html to `/`, so `/index` 301s there (seen on a preview).
    if (bare === '/index') return redirect(res, '/' + url.search);
    if (pathname.endsWith('/') && (await fileAt(`${bare}.html`))) {
      return redirect(res, bare + url.search);
    }
    if (pathname.endsWith('.html') && pathname !== '/404.html') {
      const pretty = pathname.slice(0, -'.html'.length);
      if (await fileAt(pathname)) return redirect(res, pretty + url.search);
    }

    const file = (await fileAt(pathname)) ?? (await fileAt(`${bare}.html`));
    if (file) return send(req, res, 200, file);

    const notFound = /^\/(fi|en)(\/|$)/.exec(pathname);
    const page =
      (notFound && (await fileAt(`${notFound[1]}/404.html`))) || (await fileAt('404.html'));
    if (page) return send(req, res, 404, page);
    res.writeHead(404).end('Not found');
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(port, () => {
  console.log(`Serving ${dist} at http://localhost:${port}`);
});
