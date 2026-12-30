/**
 * Serves dist/ the way Netlify does for this site, so e2e tests see real status codes:
 *
 * - `/` → index.html; `/fi/tapahtumat` → fi/tapahtumat.html (200). Existing files win
 *   over every rule ("shadowing").
 * - Netlify Pretty URLs: `/x/` → 301 `/x` and `/x.html` → 301 `/x` when `x.html` exists.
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

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      pathname = url.pathname;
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

    if (pathname === '/') return send(req, res, 200, await fileAt('index.html'));

    const bare = pathname.replace(/\/+$/, '');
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
