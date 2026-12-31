# ROKZY EVENTS

Bilingual (Finnish/English) company and event website for ROKZY EVENTS: one React
application, deployed to Netlify.

- Company website target launch: **1 January 2027**
- Expanded event website target launch: **1 February 2027**

Requirements and plan: [`docs/`](docs/).

> **Status: stage 4 P1 (SEO and prerendering).** Routing, language handling, layout and
> navigation (stage 1). Events and services content system with Live & Lauteet (stage 2).
> Contact form with Zod validation, Netlify Forms and Brevo notification and
> confirmation emails (stage 3). Prerendered pages with per-page metadata, hreflang,
> sitemap, real HTTP 404s and daily rebuilds (stage 4 P1, see
> [`docs/SEO_and_Prerendering.md`](docs/SEO_and_Prerendering.md)). The official logo
> is integrated, with temporary favicons made from it (see
> [`docs/Brand_Assets.md`](docs/Brand_Assets.md)). Client-approved copy is published;
> some images are still pending. The Finnish and English privacy notices are published
> but stay `noindex` until the company approves them after review (see
> [`docs/Privacy_Contact_Form_Review.md`](docs/Privacy_Contact_Form_Review.md#d-items-requiring-company-confirmation-before-the-notice-is-final)).
> Email sending is implemented and tested with mocks only. It is
> **not active** until the Brevo account, sending domain and Netlify environment
> variables are set up (see [`netlify/functions/README.md`](netlify/functions/README.md)).

## Tech stack

React 19 · TypeScript (strict) · Vite · React Router (`createBrowserRouter`) ·
i18next/react-i18next · CSS Modules + CSS custom properties · Vitest + React Testing
Library · Playwright · ESLint · Prettier · Husky + lint-staged · GitHub Actions · Netlify.

Contact form: Zod · Netlify Forms · Netlify Functions · Netlify Blobs · Brevo
(`@getbrevo/brevo`).

## Getting started

Requires **Node.js 22** (see `engines` in `package.json`).

```sh
npm install
npm run dev          # http://localhost:5173 — opens / which redirects to /fi or /en
```

| Command                | What it does                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run dev`          | Vite dev server                                                                                         |
| `npm run build`        | Type-check, client build, SSR build, then prerender all pages, 404s, sitemap and robots into `dist/`    |
| `npm run preview`      | Serve `dist/` like Netlify (real files, Pretty URLs, 404 rules, gzip) on port 4173                      |
| `npm run typecheck`    | TypeScript only                                                                                         |
| `npm run lint`         | ESLint                                                                                                  |
| `npm run format`       | Prettier (write) · `format:check` to verify                                                             |
| `npm test`             | Vitest unit + component tests (`test:watch` for watch mode)                                             |
| `npm run test:e2e`     | Playwright; builds and serves the production bundle automatically                                       |
| `npm run brand:assets` | Regenerate logo images, favicons and the Open Graph image from `brand/source/` (`-- --check` to verify) |

`SITE_URL` (optional) sets the absolute origin used in canonical URLs, hreflang, Open
Graph and the sitemap. On Netlify it defaults to the built-in `URL`; locally to
`http://localhost:4173`. See [`docs/SEO_and_Prerendering.md`](docs/SEO_and_Prerendering.md#site-url).

### Playwright on macOS 13

Current Playwright no longer ships its bundled Chromium for macOS 13. Run the e2e
suite against installed Google Chrome instead:

```sh
PW_CHANNEL=chrome npm run test:e2e
```

CI (Ubuntu) uses the bundled Chromium; no env var needed there. First-time setup on
other systems: `npx playwright install chromium`.

### Git hooks

`npm install` sets up Husky. The pre-commit hook runs `lint-staged` (ESLint + Prettier
on staged files).

## Project structure

```text
brand/source/          client's original logo (not deployed)
public/logos/          generated logo images and Open Graph image (plus favicon.ico, apple-touch-icon.png)
scripts/               prerender.mjs (build step), serve-dist.mjs (Netlify-like local server),
                       generate-brand-assets.mjs
src/
├── App.tsx, main.tsx, bootstrap.tsx (hydrate or render), entry-server.tsx (prerender)
├── components/
│   ├── layout/        SiteLayout, DesktopFooter, MobileBottomBar (+ dropdown menu)
│   ├── navigation/    MainNav, LanguageSwitcher, SocialLinks, HomeLogoLink
│   ├── content/       MediaCard, CardGrid, ImageFrame, DetailPage, EmptyState, ButtonLink
│   └── shared/        Logo, ContentPage, Tabs
├── features/
│   ├── home/ events/ services/ company/ contact/ privacy/ notFound/
│   │   ├── pages/       route components
│   │   ├── components/  feature components (EventCard, ServiceCard, ContactSubjectField)
│   │   └── data/        content data files (events, services, contact subjects, privacy notice)
│   ├── events/eventDates.ts   date classification, sorting and formatting (pure)
│   └── services/serviceOrder.ts
├── brand/             brandAssets.json (logo asset config), logoAssets.ts
├── data/              shared content types, content helpers, validation, social links
├── i18n/              i18next setup, languages, locales/{fi,en}/common.json
├── routes/            routes.tsx, routeTable.ts (localised paths), slugTranslation.ts
├── seo/               page metadata and status, getPageMeta, head tags, sitemap, route inventory, site URL
├── styles/            tokens.css (design tokens), global.css
├── test/              Vitest setup and helpers
└── utils/             language preference, useIsClient
tests/e2e/             Playwright specs
netlify/
├── edge-functions/    root-language-redirect (`/` and `/index.html` → /fi or /en)
├── functions/         submission-created (event), retry-contact-emails (scheduled), README
└── lib/contact/       delivery logic, Brevo adapter, Blobs store, email templates (+ tests)
```

## How routing and language work

- **The URL is the only source of truth for language.** `/fi/*` and `/en/*` route
  loaders set i18next's language before the page renders. i18next's browser detector
  is not used.
- **`src/routes/routeTable.ts`** maps each page to its Finnish and English URL segment.
  The router, navigation and language switcher all build paths from it. To rename a
  URL, change it there.
- **`/`** (and `/index.html`) redirects with a temporary **302** from a Netlify Edge
  Function, `netlify/edge-functions/root-language-redirect.ts`, before any HTML or
  JavaScript loads, keeping the query string: the `nf_lang` cookie if exactly `fi` or
  `en` (anything else is ignored), then the browser's _first_ `Accept-Language` entry
  (`en`/`en-*` → `/en`, anything else → `/fi`), then `/fi`. It is decided per request and
  sent with `Cache-Control: private, no-store` and `Netlify-CDN-Cache-Control: no-store`;
  edge function caching (`cache: "manual"`) is deliberately not enabled. Do not move it
  back into `netlify.toml` redirect rules: Netlify's CDN shared those cached 302s between
  visitors with different cookies and languages. The React index route does the same on the client
  (`npm run dev`, in-app navigation), reading the cookie, then `localStorage`
  (`rokzy.language`), then `navigator.languages`.
- **Language preference** is stored only when the visitor uses the language switcher:
  the `nf_lang` cookie (`Path=/`, `SameSite=Lax`, `Secure` on HTTPS, one year) and
  `localStorage` `rokzy.language`. A choice saved only in `localStorage` (before the
  cookie existed) is copied into the cookie by any page that loads. No other cookies.
  **Migration limitation:** the edge function redirects `/` before JavaScript runs, so such a
  visitor's _first_ visit to `/` follows `Accept-Language`; the page they land on writes
  the cookie and every later visit honours it. The landing page is not switched
  client-side: the URL stays the source of truth, and there is no second redirect.
- **Language switcher** links to the equivalent page in the other language. Detail
  pages (`/fi/tapahtumat/:slug`) are translated through the content data. Each item
  has a slug per language. Without an equivalent, it links to the target home page.
  Clicking saves the choice.
- **404**: unknown paths under `/fi` or `/en` render the branded 404 in that language,
  with a real **HTTP 404** status. Unknown, draft and untranslated slugs too. Paths
  outside both use the detected language.
- **Prerendering**: every page is built to its own HTML file (`dist/fi/tapahtumat.html`
  etc.) with its content and metadata, then hydrated in the browser. Netlify serves the
  files directly; `netlify.toml` has only the 404 rules (no SPA fallback). The root
  shell `dist/index.html` keeps a client-side redirect and a `<noscript>` fallback to
  `/fi` in case it is ever served. Details: [`docs/SEO_and_Prerendering.md`](docs/SEO_and_Prerendering.md).
- Page routes other than home and 404 are code-split (`lazy`); the prerender links each
  page's chunk so it is styled before hydration.

## Content

Content lives in data files, not components. Adding an event or service is a data
change only.

### Model

Every item (`ContentItem` in `src/data/types.ts`) has a language-independent `id`, an
optional main `image` (`src`, per-language `alt`, optional `objectPosition` for 16:9
cropping), an optional `gallery`, and a `content` block **per language**:
`{ slug, name, summary, description? }`. A language block may be left out. The item
then does not exist in that language: its URL is a 404, and the language switcher goes
to that language's home page. Each language block may set `contentStatus:
'placeholder'` while its copy or assets are pending: the page is still published but
gets `noindex` and stays out of the sitemap until it is set to `ready` (the default).

- **Events** (`src/features/events/data/events.ts`): `date` (`YYYY-MM-DD`, Finnish
  time), optional `time` (`HH:MM`), optional `status: 'draft'` (hidden everywhere), and
  per language `location` and optional `links`.
- **Services** (`src/features/services/data/services.ts`): `order` (display order,
  ascending, unique), optional `cta` (`label` per language and a `contactSubject`), and
  per language optional `facts` (supporting info shown as a description list).
- **Contact subjects** (`src/features/contact/data/contactSubjects.ts`): ids used in
  `?subject=<id>`. The Live & Lauteet CTA links to `/fi/yhteydenotto?subject=live-lauteet`.
  The selected subject is kept in the URL. The language switcher carries a valid
  `?subject=` to the other language; unknown values are ignored.
- `src/data/validateContent.ts` checks ids, slugs, alt text, dates, times, orders and
  CTA labels. A unit test runs it against the real data, so invalid content fails CI.
- UI strings: `src/i18n/locales/{fi,en}/common.json`. A unit test enforces that both
  languages define the same keys. There is no silent fallback to Finnish.

### Event dates

An event is **upcoming** if its date is today or later in **Finnish time**
(`Europe/Helsinki`), and **past** otherwise. "Today" is computed as a calendar date in
Helsinki and compared as a string, so the visitor's timezone never matters. Upcoming
events are sorted nearest first and past events most recent first (by date, then time).
The selected tab is kept in the URL (`?tab=past`).

Prerendered pages are classified on the build date; the browser re-classifies with
its own date right after hydration, so the tabs are always correct. A daily rebuild
(`.github/workflows/daily-rebuild.yml`) keeps the static HTML fresh for search engines.

### Daily rebuild

The workflow calls a Netlify build hook stored in the repository secret
`NETLIFY_BUILD_HOOK_URL`. **Neither exists yet.** Setup (3 steps) is in
[`docs/SEO_and_Prerendering.md`](docs/SEO_and_Prerendering.md#daily-rebuild). Until
then the workflow only logs a warning.

### Current data

`events` is **deliberately empty**. `services` contains Live & Lauteet: name, tagline,
summary and description are the client-approved copy (Finnish is the source; English is
our translation), and the facts restate it. The image is still pending, so a marked
placeholder frame renders; the page is indexable in both languages. Add content only
when it is client-approved.

- `src/data/socialLinks.ts`: social profiles. Icons render only when entries exist.

## SEO

- Metadata per page and language: title, description, `robots`, canonical, hreflang and
  Open Graph, from `getPageMeta` (`src/seo/pageMeta.ts`). The same data is used in the
  prerendered HTML and on client-side navigation.
- Static page titles, descriptions and `contentStatus`: `src/seo/pageMetadata.ts`.
  **The home page copy is approved (`approved`); all other descriptions are drafts from
  the requirements specification, marked `pending-approval`.** Detail pages use the
  item's name and summary.
- hreflang links only pages that exist and are indexable in both languages, plus
  `x-default` → `/` for the home pages.
- `sitemap.xml` and `robots.txt` are generated at build time; `public/robots.txt` no
  longer exists.

## Design tokens

`src/styles/tokens.css` holds colours, type, spacing, bar heights and transitions.
Colours are provisional and unchanged since the logo was integrated (its rose is about
`#783858`, see [`docs/Brand_Assets.md`](docs/Brand_Assets.md)). Contrast notes:

- `--color-accent` `#8f3f63` is about 3.1:1 on black. Use it for decoration, borders
  and large text only.
- `--color-accent-strong` `#c16b8c` is about 5.7:1. Use it for text, hover and focus.

Hover styles are wrapped in `@media (hover: hover)`, so touch devices do not depend on
them. `prefers-reduced-motion` disables the page fade and menu animation.

## Contact form and email

- Form: `src/features/contact/components/ContactForm.tsx`. Validation:
  `src/features/contact/contactSchema.ts`, a Zod schema shared with the server.
  Error messages are localised from error codes.
- Submission: URL-encoded POST to `/fi` (Netlify Forms; `CONTACT_FORM_ENDPOINT` in
  `submitContactForm.ts`). Not `/`, so future redirects on the root URL cannot
  intercept it. `index.html` (the template of every page) contains the
  hidden static blueprint Netlify needs to detect the client-rendered form. Its
  field names are checked by tests. The honeypot field is `bot-field`.
- Email: the `submission-created` Netlify event function sends the company
  notification and the visitor confirmation through Brevo. Each email is
  deduplicated with its own Netlify Blobs record, and failures are retried
  hourly. Architecture, failure handling, admin runbook, setup and the production
  test checklist: [`netlify/functions/README.md`](netlify/functions/README.md).
- Privacy: the notice copy is in `src/features/privacy/data/privacyNotice.ts`. What it
  is based on, and what the company still has to confirm:
  [`docs/Privacy_Contact_Form_Review.md`](docs/Privacy_Contact_Form_Review.md).

## Environment variables

See [`.env.example`](.env.example). They are used only by Netlify Functions and set
in Netlify's environment variables (Functions scope). They are never committed or
exposed to client code. Nothing is needed for local development or tests.

## Open decisions

| Decision                             | Current behaviour / proposal                                                                                                                                                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Meta descriptions**                | Home page: approved. Other pages: drafted from the requirements specification and marked `pending-approval` in `src/seo/pageMetadata.ts`. Client to review.                                                                                                                            |
| **Production domain / www**          | Decided: `https://www.rokzyevents.com` (www), Netlify's primary domain. Canonical, hreflang and Open Graph URLs use Netlify's `URL` (or `SITE_URL` to override); the domain is not hard-coded.                                                                                         |
| **Favicon / vector logo**            | Temporary favicons use the whole emblem, which is not legible at 16–32 px. Ask the client for an official favicon or monogram and an SVG, AI or EPS logo source.                                                                                                                       |
| **Browser language detection**       | Only the _primary_ browser language is used, per spec. A visitor with `["sv", "en"]` gets Finnish. Alternative: the first supported language in the list.                                                                                                                              |
| **Email retention / privacy notice** | Delivery records are deleted after 30 days (implemented). Netlify Forms submissions are not deleted by our code. The company's practice is a manual, annual review of stored emails, with no fixed period. Brevo retention is not verified. See `docs/Privacy_Contact_Form_Review.md`. |
| **Email logo / English slogan**      | Text wordmark until `EMAIL_LOGO_URL` points to the hosted emblem (needs the production domain). Finnish slogan in both languages until the English one arrives.                                                                                                                        |
| **Company notification language**    | The notification is in Finnish, whatever language the visitor used.                                                                                                                                                                                                                    |
| **Privacy link in main nav**         | Decided: not in the footer or mobile menu navigation. The privacy notice is linked from the note under the contact form; `/fi/tietosuoja` and `/en/privacy` are unchanged.                                                                                                             |
| **Cookie banner**                    | Needs assessment against the final setup (Netlify Web Analytics is not enabled; the `nf_lang` language cookie and `localStorage` preference are described in the privacy notice). Not assumed unnecessary.                                                                             |
| **React Router major version**       | On 7.x: RR 8 requires Node ≥ 22.22 and local Node is 22.20. Upgrading is a small change once Node is updated.                                                                                                                                                                          |
| **Query on language switch**         | Only the contact page's valid `?subject=` is kept. `?tab=past` on events is dropped, as before. Values typed into the contact form are lost on a language switch.                                                                                                                      |
| **Multi-day events**                 | Events have a single date. If multi-day events are needed, add an optional `endDate` and classify on it.                                                                                                                                                                               |
| **UI microcopy**                     | Nav labels, 404 text, menu labels etc. are provisional and need client review.                                                                                                                                                                                                         |

## Open items from the client

Final domain and DNS · company notification email · Brevo account, sending-domain DNS
and sender verification · the privacy items in
[`docs/Privacy_Contact_Form_Review.md`](docs/Privacy_Contact_Form_Review.md#d-items-requiring-company-confirmation-before-the-notice-is-final)
· social media URLs · official favicon and vector logo · images · founder
portrait · Finnish and English copy · Live & Lauteet image · final
contact-form subjects · first event name, image, date and teaser · approval of the published privacy notice.

## Next stages

1. ~~Shared UI: event/service cards, listing/detail templates, events tabs with date
   classification.~~ Done in stage 2, together with services and Live & Lauteet.
2. Pages: home, first event teaser (data only), company, ~~privacy notice~~ (published;
   company review pending).
3. ~~Contact form (Zod, Netlify Forms, honeypot) and the email functions.~~ Done in
   stage 3. Pending: external Brevo/Netlify setup and a production email test.
4. Quality: ~~SEO and prerendering, real 404s, sitemap, daily rebuild~~ (stage 4 P1).
   Next (P2): accessibility audit, image pipeline, analytics and cookie assessment,
   launch checklist. Pending: Deploy Preview check of status codes, build hook setup.
