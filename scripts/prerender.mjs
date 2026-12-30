/**
 * Build step 3 of 3 (after the client build and the SSR build): writes a static HTML
 * file for every page, the localised 404 pages, sitemap.xml and robots.txt into dist/.
 *
 *   dist/index.html          root shell: client-side language redirect, <noscript>
 *                            fallback to /fi, Netlify Forms blueprint, home hreflang
 *                            cluster (the root edge function 302s `/` and /index.html)
 *   dist/fi.html, dist/fi/tapahtumat.html, dist/fi/palvelut/<slug>.html, …
 *   dist/fi/404.html, dist/en/404.html, dist/404.html   served with status 404 by the
 *                            rules in netlify.toml
 *
 * Each page gets its own <title>, description, robots, canonical, hreflang and Open
 * Graph tags, the rendered markup, its loader data for hydration, and <link> tags for
 * the CSS/JS chunks of its lazily loaded page module.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');

const server = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);
const manifest = JSON.parse(await readFile(path.join(dist, '.vite', 'manifest.json'), 'utf8'));
const template = await readFile(path.join(dist, 'index.html'), 'utf8');

const TITLE = '<title>ROKZY EVENTS</title>';
const ROOT = '<div id="root"></div>';
const HTML_LANG = '<html lang="fi">';
for (const marker of [TITLE, ROOT, HTML_LANG, '</head>', '<script type="module"']) {
  if (!template.includes(marker)) throw new Error(`dist/index.html is missing "${marker}"`);
}

/** CSS files and JS chunks needed by a lazy page module, following static imports. */
function assetsFor(moduleIds) {
  const css = new Set();
  const js = new Set();
  const visit = (id) => {
    const chunk = manifest[id];
    if (!chunk || js.has(chunk.file)) return;
    js.add(chunk.file);
    for (const file of chunk.css ?? []) css.add(file);
    for (const imported of chunk.imports ?? []) visit(imported);
  };
  for (const id of moduleIds) {
    if (!manifest[id]) throw new Error(`Page module ${id} is not in the Vite manifest`);
    visit(id);
  }
  // The entry chunk and its CSS are already referenced by index.html.
  const entry = manifest['index.html'];
  const already = new Set([
    entry.file,
    ...(entry.css ?? []),
    ...(entry.imports ?? []).map((id) => manifest[id].file),
  ]);
  return {
    css: [...css].filter((file) => !already.has(file)),
    js: [...js].filter((file) => !already.has(file)),
  };
}

/** JSON for an inline <script>, safe against `</script>` and line separators. */
const inlineJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

function pageHtml({ language, headHtml, appHtml, hydrationData, assets }) {
  const links = [
    ...assets.css.map((file) => `<link rel="stylesheet" crossorigin href="/${file}">`),
    ...assets.js.map((file) => `<link rel="modulepreload" crossorigin href="/${file}">`),
  ];
  const hydration = hydrationData
    ? `<script>window.__staticRouterHydrationData = ${inlineJson(hydrationData)};</script>\n  `
    : '';
  // Page chunk links go last in <head>, after the entry CSS, matching the order a
  // client-side navigation produces.
  return template
    .replace(HTML_LANG, `<html lang="${language}">`)
    .replace(TITLE, headHtml)
    .replace('</head>', links.length ? `  ${links.join('\n    ')}\n  </head>` : '</head>')
    .replace(ROOT, `<div id="root">${appHtml}</div>`)
    .replace('<script type="module"', `${hydration}<script type="module"`);
}

async function write(file, content) {
  const target = path.join(dist, file);
  if (!target.startsWith(dist + path.sep))
    throw new Error(`Refusing to write outside dist: ${file}`);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}

const paths = server.listPagePaths();
const written = [];

// Pages: rendered sequentially (i18next is shared state).
for (const pagePath of paths) {
  const page = await server.renderPage(pagePath);
  const file = server.outputFileFor(pagePath);
  await write(
    file,
    pageHtml({
      language: page.language,
      headHtml: server.renderHeadTags(page.meta),
      appHtml: page.appHtml,
      hydrationData: page.hydrationData,
      assets: assetsFor(page.pageModules),
    }),
  );
  written.push(`${file}${page.meta.indexable ? '' : '  (noindex)'}`);
}

// 404 pages. No hydration data: Netlify serves them for arbitrary URLs, so the browser
// renders the app for the real URL instead of hydrating markup made for another path.
for (const [language, renderPath] of Object.entries(server.NOT_FOUND_RENDER_PATHS)) {
  const page = await server.renderPage(renderPath);
  if (page.meta.kind !== 'notFound') throw new Error(`${renderPath} did not render the 404 page`);
  const html = pageHtml({
    language,
    headHtml: server.renderHeadTags(page.meta),
    appHtml: page.appHtml,
    hydrationData: null,
    assets: { css: [], js: [] },
  });
  await write(`${language}/404.html`, html);
  written.push(`${language}/404.html`);
  // Unknown paths outside /fi and /en: Finnish markup (the default language); the
  // browser then renders the 404 in the visitor's detected language.
  if (language === 'fi') {
    await write('404.html', html);
    written.push('404.html');
  }
}

// Root shell: empty root and client-side redirect, plus metadata. The root edge function
// answers `/` and `/index.html` with a 302, so this file is normally never served; the <noscript>
// fallback covers the case where the shell is served anyway and JavaScript is off.
// Root shell only, never the shared template: on other pages it would redirect away.
const ROOT_NOSCRIPT_HEAD = '<noscript><meta http-equiv="refresh" content="0; url=/fi"></noscript>';
const ROOT_NOSCRIPT_BODY =
  '<noscript><p><a href="/fi" hreflang="fi" lang="fi">Suomeksi</a> · ' +
  '<a href="/en" hreflang="en" lang="en">In English</a></p></noscript>';
await write(
  'index.html',
  template
    .replace(TITLE, `${server.renderHeadTags(server.getRootMeta())}\n    ${ROOT_NOSCRIPT_HEAD}`)
    .replace(ROOT, `${ROOT}\n    ${ROOT_NOSCRIPT_BODY}`),
);

const sitemap = server.buildSitemap(paths, server.SITE_URL);
await write('sitemap.xml', sitemap);
await write('robots.txt', server.buildRobotsTxt(server.SITE_URL));

// The manifest and SSR bundle are build inputs only; do not deploy them.
await rm(path.join(dist, '.vite'), { recursive: true, force: true });
await rm(ssrDir, { recursive: true, force: true });

const indexed = (sitemap.match(/<loc>/g) ?? []).length;
console.log(`Prerendered ${written.length} files for ${server.SITE_URL}:`);
for (const line of written) console.log(`  ${line}`);
console.log(`sitemap.xml: ${indexed} indexable URLs. robots.txt written.`);
