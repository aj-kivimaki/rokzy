# SEO, prerendering and 404 handling

Technical reference for Stage 4 P1. Covers what is implemented, how it works, and what
still has to be configured or approved outside the code.

## Summary

| Area                 | Implementation                                                                                    | Status                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Prerendering         | Build-time static HTML for every page, React Router data mode kept (no framework mode)             | Done, tested locally                                             |
| Metadata             | Title, description, robots, canonical, hreflang, Open Graph per page and language                 | Done. Home copy approved; other descriptions are **drafts pending client approval**        |
| Indexing control     | Explicit `contentStatus` (`ready` / `placeholder`) drives `noindex` and sitemap inclusion          | Done                                                             |
| Sitemap / robots     | Generated at build time from the same route list and metadata                                     | Done                                                             |
| HTTP 404             | Localised 404 pages served with status 404 by Netlify rules; no SPA fallback                       | Done locally; **confirm on a Deploy Preview** (see below)        |
| Event freshness      | Browser re-classifies events after hydration; daily rebuild via GitHub Actions + Netlify build hook | Code done; **build hook and secret must be created manually**    |
| Canonical domain     | `SITE_URL`, else Netlify's `URL`; nothing hard-coded                                               | Production domain not decided yet                                |

## Build pipeline

`npm run build` runs four steps:

1. `tsc -b`: type-check.
2. `vite build`: client bundle in `dist/`, plus `dist/.vite/manifest.json`.
3. `vite build --ssr src/entry-server.tsx --outDir dist-ssr`: a Node bundle of the same
   routes and components, used only by the next step.
4. `node scripts/prerender.mjs`: renders every page and writes:

   | File                                                   | Purpose                                                                  |
   | ------------------------------------------------------ | ------------------------------------------------------------------------ |
   | `dist/fi.html`, `dist/fi/tapahtumat.html`, …           | One file per page and language, including detail pages                   |
   | `dist/fi/palvelut/<slug>.html`, `dist/en/events/<slug>.html` | One per visible (non-draft) event/service per translated language     |
   | `dist/fi/404.html`, `dist/en/404.html`, `dist/404.html` | Branded 404 pages (served with status 404)                              |
   | `dist/index.html`                                      | Root shell: client-side redirect + `<noscript>` → `/fi` (the root edge function 302s `/` and `/index.html` first) |
   | `dist/sitemap.xml`, `dist/robots.txt`                  | Generated                                                                |

   It then deletes `dist/.vite` and `dist-ssr`, which are build inputs only.

The file layout (`fi/tapahtumat.html`, not `fi/tapahtumat/index.html`) matches Netlify's
default "Pretty URLs" behaviour: `/fi/tapahtumat` is served directly with 200 and
`/fi/tapahtumat/` is 301-redirected to it. The other layout would 301 every canonical
URL to a trailing-slash variant.

Each page file contains:

- `<html lang="fi|en">`;
- the page's head tags (see [Metadata](#metadata));
- the rendered markup inside `#root`;
- `window.__staticRouterHydrationData` (loader data, currently only the build date);
- `<link rel="stylesheet">` and `<link rel="modulepreload">` for the page's lazily
  loaded chunk, found through the Vite manifest via each lazy route's
  `handle.pageModule` (`src/routes/routes.tsx`). This prevents an unstyled flash and a
  JS request waterfall before hydration.

**Adding content needs no code change.** Add an event or service to its data file and
deploy: the route inventory (`src/seo/routeInventory.ts`) reads the data at build time.

## Hydration

`src/main.tsx` calls `startApp` (`src/bootstrap.tsx`):

- **Prerendered pages** (hydration data present): set the i18next language from the
  URL, load the matched lazy route modules, then `hydrateRoot`. Loaders do not run again.
- **Root shell and 404 pages**: create the router, wait for it to initialise (the root
  redirect, or the 404 route), then render. 404 pages are deliberately **not**
  hydrated: Netlify serves the same file for many different URLs, so the markup cannot
  match every URL exactly.

### Values the static HTML cannot know

React does not repair mismatched attributes during hydration, so components must render
exactly what the server rendered first. `useIsClient()` (`src/utils/useIsClient.ts`) is
`false` during server rendering and hydration and `true` immediately afterwards. It is
used for:

| Value                               | Prerendered as        | After hydration                    |
| ----------------------------------- | --------------------- | ---------------------------------- |
| Events tab (`?tab=past`)            | Upcoming              | Tab from the URL                   |
| Contact subject (`?subject=`)       | None selected         | Subject from the URL               |
| Language switcher query (`?subject=`) | Not carried         | Carried to the other language      |
| "Today" for events                  | Build date            | Browser's current date in Finland  |

"Today" comes from the language route loader (`{ today }`), which is serialised into the
hydration data, so hydration uses the build date and then switches to the real date
(`useFinnishToday`). Upcoming/past tabs are therefore correct for visitors even if the
last build is days old. The loader does not revalidate on query-only navigations.

Tests: `src/bootstrap.test.tsx` renders with the real server entry and hydrates with
the real bootstrap, failing on any recoverable error or `console.error`. It covers the
query parameters and a stale build date. Breaking `useIsClient` makes these tests fail.

## Metadata

`getPageMeta(pathname, fallbackLanguage)` (`src/seo/pageMeta.ts`) is the single source
for both the prerendered `<head>` and client-side navigation (`SiteLayout` applies it
with `applyHeadTags`). Managed tags carry `data-page-meta`, so they are replaced, never
duplicated.

| Tag                                   | Rule                                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| `<title>`                             | `<page title> \| ROKZY EVENTS`; home pages use `ROKZY EVENTS`                                |
| `meta description`                    | Static pages: `src/seo/pageMetadata.ts`. Detail pages: the item's `summary`                  |
| `meta robots`                         | `noindex` for placeholder pages and 404s; omitted for indexable pages                        |
| `link rel=canonical`                  | Absolute, self-referencing, no trailing slash; indexable pages only                          |
| `link rel=alternate hreflang`         | Only when **both** language versions exist **and** are indexable; `x-default` → `/` for home |
| `og:title/description/url/locale/type/site_name` | Same values; `og:locale` `fi_FI` / `en_GB`. Home pages and `/` use the slogan (`brand.slogan`) as the title |
| `og:locale:alternate`                 | Locale of each other language listed in hreflang (none on noindex pages)                     |
| `og:image` (+ `:alt/:width/:height/:type`) | The page's own image on detail pages; otherwise the logo emblem (1200×630, see `docs/Brand_Assets.md`) |
| `twitter:card/title/description/image/image:alt` | `summary_large_image`, with the same values as Open Graph                          |

Language equivalence for hreflang uses the same function as the language switcher
(`getAlternatePath`), so hreflang never points to a page that does not exist in the
other language.

### Indexing is driven by explicit status

- **Static pages:** `contentStatus` in `src/seo/pageMetadata.ts`.
- **Events and services:** optional `contentStatus` on each language block in the data
  files (default `ready`).

`placeholder` pages are still prerendered and served with 200, but get `noindex`, no
canonical and no hreflang, and are left out of the sitemap. Setting the status to
`ready` makes the page indexable on the next build. Text is never inspected to decide
this. `validateContent` only refuses content whose copy contains `[PLACEHOLDER]` or
`[PAIKKAMERKKI]` without `placeholder` status, as a safety net.

Current status:

| Page           | FI          | EN          | Pending                                                                 |
| -------------- | ----------- | ----------- | ----------------------------------------------------------------------- |
| Home           | ready       | ready       |                                                                         |
| Events         | ready       | ready       |                                                                         |
| Services       | ready       | ready       |                                                                         |
| Live & Lauteet | ready       | ready       | Image                                                                   |
| Company        | ready       | ready       | Founder portrait                                                        |
| Contact        | ready       | ready       | Final subject list (client to confirm)                                  |
| Privacy        | placeholder | placeholder | Notice published; noindex until the company approves it (below)        |

The privacy notice is real, published copy. It keeps `contentStatus: 'placeholder'`
only to stay `noindex` and out of the sitemap until the items in
[`Privacy_Contact_Form_Review.md`](Privacy_Contact_Form_Review.md#d-items-requiring-company-confirmation-before-the-notice-is-final)
are confirmed. It contains no placeholder text.

Missing images alone do not make a page a placeholder; they show a marked placeholder
frame and are tracked in the client content list.

### Descriptions pending approval

The home page copy (FI and EN) is approved by the project owner and marked
`copyStatus: 'approved'`: the meta, Open Graph and X description, and the sharing title
(the Finnish slogan, used on both language versions). All other titles and descriptions
in `src/seo/pageMetadata.ts` are drafts restating the approved requirements
specification, marked `copyStatus: 'pending-approval'`. A test enforces that they
contain no placeholder text and stay within 160 characters, and that only the home page
is approved. After client review, update the wording, set `copyStatus: 'approved'` and
update that test.

## Site URL

Resolved once at build time (`src/seo/siteUrl.ts`, used by `vite.config.ts`):

1. `SITE_URL`, if set (bare origin, e.g. `https://www.example.com`);
2. otherwise Netlify's built-in `URL`: the `*.netlify.app` address, or the custom
   primary domain once one is configured;
3. otherwise `http://localhost:4173` for local builds and tests. A Netlify production
   build without `SITE_URL` or `URL` fails rather than publish localhost URLs.

Deploy Previews also receive the production `URL`, so their canonicals point to
production. Netlify adds `X-Robots-Tag: noindex` to Deploy Previews. Whether branch
deploys get the same header is not documented; check if branch deploys are used.

**Before launch:** once the production domain is set as Netlify's primary domain, a
new deploy picks it up through `URL`. Set `SITE_URL` only to override that.

## HTTP status codes

`/` and `/index.html` are answered by the Edge Function
`netlify/edge-functions/root-language-redirect.ts` (inline `config`: exactly those two
paths, `GET`/`HEAD`). Edge functions run before redirect rules and static files, and a
returned response ends the chain. Its 302 carries `Cache-Control: private, no-store` and
`Netlify-CDN-Cache-Control: no-store`, and `cache: "manual"` is not set, so nothing is
stored by the CDN. (An earlier version used `Language`-conditioned `[[redirects]]` for
`/`; a Deploy Preview showed Netlify's CDN serving those cached 302s to visitors with a
different cookie or language, so they were removed.)

`netlify.toml` has no SPA fallback and only the 404 rules, which are not forced, so a
real file always wins:

```toml
[[redirects]]
  from = "/fi/*"
  to = "/fi/404.html"
  status = 404
# … same for /en/*, then /* → /404.html
```

| Request                                | Result                                                    |
| -------------------------------------- | --------------------------------------------------------- |
| Known page, e.g. `/fi/palvelut`        | 200, prerendered file                                     |
| Trailing slash, e.g. `/fi/palvelut/`   | 301 → `/fi/palvelut` (Netlify Pretty URLs)                |
| Unknown path under `/fi` or `/en`      | 404, localised branded page                               |
| Unknown or draft slug                  | 404 (no file is generated for it)                         |
| Item not translated into that language | 404                                                       |
| Anything else (`/nope`, missing asset) | 404, `404.html` (Finnish markup; the browser re-renders in the detected language) |
| `/`, `/index.html` (`nf_lang=en`, or no valid cookie and first `Accept-Language` `en`/`en-*`) | 302 → `/en`, query kept, `no-store` |
| `/`, `/index.html` (`nf_lang=fi`, or no valid cookie and anything else / no header)          | 302 → `/fi`, query kept, `no-store` |
| `/index`                               | 301 → `/` (Netlify Pretty URLs)                           |
| `POST /fi` (Netlify Forms)             | Handled by Netlify Forms; the blueprint is in every page  |

Locally, `scripts/serve-dist.mjs` mirrors this behaviour (including gzip) and runs the
edge function module itself for `/` and `/index.html`; `npm run test:e2e` asserts the
status codes. It has no CDN, so it cannot show caching: only a Deploy Preview can.
`netlify/netlifyToml.test.ts` checks the rules in `netlify.toml`, and
`netlify/rootLanguageRedirect.test.ts` the edge function.

**Limitations / to verify on the first Deploy Preview:**

- Netlify's docs do not state whether `/fi/*` also matches `/fi` exactly. It does not
  matter here (`fi.html` exists and wins), but check `curl -I <preview>/fi`.
- Check: `curl -I <preview>/fi/ei-ole` → `404`; `curl -I <preview>/fi/palvelut/` → `301`;
  `curl -I <preview>/fi/palvelut` → `200`; and that the `contact` form still appears
  under Netlify → Forms after the deploy.
- `/fi/404.html` itself is also reachable at `/fi/404` with 200 (Pretty URLs). It is
  `noindex` and not linked anywhere.
- Netlify Forms submissions post to `/fi`, which no rule redirects.
- Root redirect, on the Deploy Preview, for both `/` and `/index.html`:
  `curl -sI <preview>/ -H 'Accept-Language: en-GB'` → `302`, `location: /en`;
  `-H 'Accept-Language: sv-SE,en'` → `/fi`; no header → `/fi`;
  `-H 'Accept-Language: en-GB' -H 'Cookie: nf_lang=fi'` → `/fi`;
  `-H 'Accept-Language: fi' -H 'Cookie: nf_lang=en'` → `/en`;
  `-H 'Accept-Language: en-GB' -H 'Cookie: nf_lang=de'` → `/en`; `<preview>/?a=1` keeps
  `?a=1`; `/fi`, `/en` → `200` with no `location`; the `contact` form is still listed
  under Netlify → Forms.
- CDN isolation: alternate many requests to `/` between visitor types (English/Finnish
  browser, with and without `nf_lang`) without cache-busting. Every response must match
  its own headers, and `cache-status` must never show a `hit` for `/` or `/index.html`.

## Sitemap and robots

`buildSitemap` lists each indexable page once at its canonical URL, with `xhtml:link`
alternates identical to the page's hreflang tags. It excludes placeholder pages, drafts,
untranslated items and 404 pages. `robots.txt` allows everything (noindex is handled per
page, which requires crawling) and points to the absolute sitemap URL.

Current sitemap (5 URLs): `/fi`, `/fi/tapahtumat`, `/fi/palvelut`, `/en/events`,
`/en/services`. It grows automatically as pages are marked `ready`.

## Daily rebuild

`.github/workflows/daily-rebuild.yml` POSTs to a Netlify build hook at 22:05 UTC (00:05
Finnish winter time, 01:05 summer time), and can be run manually. Without the secret it
logs a warning and does nothing. Manual setup:

1. Netlify → Project configuration → Build & deploy → Continuous deployment → **Build
   hooks** → Add build hook. Name: `Daily rebuild`, branch: the production branch
   (`main`). Copy the URL.
2. GitHub → repository → Settings → Secrets and variables → Actions → **New repository
   secret**. Name: `NETLIFY_BUILD_HOOK_URL`, value: the hook URL. Treat it as a secret:
   anyone with it can trigger builds.
3. GitHub → Actions → **Daily rebuild** → Run workflow, and check that a new production
   deploy starts in Netlify.

Notes: GitHub disables scheduled workflows in a repository after 60 days without
activity; re-enable it from the Actions tab if that happens. Each rebuild uses Netlify
build minutes (one short build per day).
