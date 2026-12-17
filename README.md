# ROKZY EVENTS

Bilingual (Finnish/English) company and event website for ROKZY EVENTS: one React
application, deployed to Netlify.

- Company website target launch: **1 January 2027**
- Expanded event website target launch: **1 February 2027**

Requirements and plan: [`docs/`](docs/).

> **Status: stage 3 (contact form and email).** Routing, language handling, layout and
> navigation (stage 1). Events and services content system with Live & Lauteet (stage 2).
> Contact form with Zod validation, Netlify Forms and Brevo notification and
> confirmation emails (stage 3). Client copy, logo and images are still
> **placeholders**. Email sending is implemented and tested with mocks only. It is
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

| Command             | What it does                                                      |
| ------------------- | ----------------------------------------------------------------- |
| `npm run dev`       | Vite dev server                                                   |
| `npm run build`     | Type-check (`tsc -b`) and production build to `dist/`             |
| `npm run preview`   | Serve the production build locally                                |
| `npm run typecheck` | TypeScript only                                                   |
| `npm run lint`      | ESLint                                                            |
| `npm run format`    | Prettier (write) · `format:check` to verify                       |
| `npm test`          | Vitest unit + component tests (`test:watch` for watch mode)       |
| `npm run test:e2e`  | Playwright; builds and serves the production bundle automatically |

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
src/
├── App.tsx, main.tsx
├── components/
│   ├── layout/        SiteLayout, DesktopFooter, MobileBottomBar (+ dropdown menu)
│   ├── navigation/    MainNav, LanguageSwitcher, SocialLinks, HomeLogoLink
│   ├── content/       MediaCard, CardGrid, ImageFrame, DetailPage, EmptyState, ButtonLink
│   └── shared/        Logo (placeholder), ContentPage, Tabs, PlaceholderPage, PlaceholderNotice
├── features/
│   ├── home/ events/ services/ company/ contact/ privacy/ notFound/
│   │   ├── pages/       route components
│   │   ├── components/  feature components (EventCard, ServiceCard, ContactSubjectField)
│   │   └── data/        content data files (events, services, contact subjects)
│   ├── events/eventDates.ts   date classification, sorting and formatting (pure)
│   └── services/serviceOrder.ts
├── data/              shared content types, content helpers, validation, social links
├── i18n/              i18next setup, languages, locales/{fi,en}/common.json
├── routes/            routes.tsx, routeTable.ts (localised paths), slugTranslation.ts
├── styles/            tokens.css (design tokens), global.css
├── test/              Vitest setup and helpers
└── utils/             language preference, document title
tests/e2e/             Playwright specs
netlify/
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
- **`/`** redirects using: saved preference in `localStorage` (`rokzy.language`), then
  the browser's _primary_ language (Finnish → `/fi`, English → `/en`), then `/fi`.
- **Language switcher** links to the equivalent page in the other language. Detail
  pages (`/fi/tapahtumat/:slug`) are translated through the content data. Each item
  has a slug per language. Without an equivalent, it links to the target home page.
  Clicking saves the choice.
- **404**: unknown paths under `/fi` or `/en` render the branded 404 in that language.
  Unknown slugs also render 404. Paths outside both use the detected language.
- **Netlify**: `netlify.toml` rewrites all paths to `index.html` (status 200), so
  direct navigation and refresh work on nested routes.
- Page routes other than home and 404 are code-split (`lazy`).

## Content

Content lives in data files, not components. Adding an event or service is a data
change only.

### Model

Every item (`ContentItem` in `src/data/types.ts`) has a language-independent `id`, an
optional main `image` (`src`, per-language `alt`, optional `objectPosition` for 16:9
cropping), an optional `gallery`, and a `content` block **per language**:
`{ slug, name, summary, description? }`. A language block may be left out. The item
then does not exist in that language: its URL is a 404, and the language switcher goes
to that language's home page.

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

### Current data

`events` is **deliberately empty**. `services` contains Live & Lauteet: the summary and
facts restate the concept from the requirements specification (the Finnish wording is
ours and needs client review). The full description is a marked `[PLACEHOLDER]`, and
there is no image yet, so a marked placeholder frame renders. Add content only when it
is client-approved.

- `src/data/socialLinks.ts`: social profiles. Icons render only when entries exist.

## Design tokens

`src/styles/tokens.css` holds colours, type, spacing, bar heights and transitions.
Colours are provisional until checked against the final logo. Contrast notes:

- `--color-accent` `#8f3f63` is about 3.1:1 on black. Use it for decoration, borders
  and large text only.
- `--color-accent-strong` `#c16b8c` is about 5.7:1. Use it for text, hover and focus.

Hover styles are wrapped in `@media (hover: hover)`, so touch devices do not depend on
them. `prefers-reduced-motion` disables the page fade and menu animation.

## Contact form and email

- Form: `src/features/contact/components/ContactForm.tsx`. Validation:
  `src/features/contact/contactSchema.ts`, a Zod schema shared with the server.
  Error messages are localised from error codes.
- Submission: URL-encoded POST to `/` (Netlify Forms). `index.html` contains the
  hidden static blueprint Netlify needs to detect the client-rendered form. Its
  field names are checked by tests. The honeypot field is `bot-field`.
- Email: the `submission-created` Netlify event function sends the company
  notification and the visitor confirmation through Brevo. Each email is
  deduplicated with its own Netlify Blobs record, and failures are retried
  hourly. Architecture, failure handling, admin runbook, setup and the production
  test checklist: [`netlify/functions/README.md`](netlify/functions/README.md).
- Privacy notice changes needed: [`docs/Privacy_Contact_Form_Review.md`](docs/Privacy_Contact_Form_Review.md).

## Environment variables

See [`.env.example`](.env.example). They are used only by Netlify Functions and set
in Netlify's environment variables (Functions scope). They are never committed or
exposed to client code. Nothing is needed for local development or tests.

## Open decisions

| Decision                             | Current behaviour / proposal                                                                                                                                                                                                                                                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SPA indexability / prerendering**  | Not done yet. Every route currently serves the same `index.html` (one `<title>`, HTTP 200 for 404s). Proposal for the SEO stage: build-time static prerender of the 16 known routes, each with its own title, description, canonical, hreflang and OG tags, plus a real `404.html`. Evaluate before considering SSR. |
| **Browser language detection**       | Only the _primary_ browser language is used, per spec. A visitor with `["sv", "en"]` gets Finnish. Alternative: the first supported language in the list.                                                                                                                                                            |
| **Email retention / privacy notice** | Retention periods for Netlify Forms submissions, mailbox copies, Brevo logs and delivery records are not decided. See `docs/Privacy_Contact_Form_Review.md`.                                                                                                                                                         |
| **Email logo / English slogan**      | No hosted logo yet, so emails show a text wordmark (`EMAIL_LOGO_URL` unset). Emails use the Finnish slogan in both languages until the English one is supplied.                                                                                                                                                      |
| **Company notification language**    | The notification is in Finnish, whatever language the visitor used.                                                                                                                                                                                                                                                  |
| **Privacy link in main nav**         | Currently the last nav item. It could move to a secondary position.                                                                                                                                                                                                                                                  |
| **Cookie banner**                    | Needs assessment against the final setup (Netlify Analytics, `localStorage` language preference). Not assumed unnecessary.                                                                                                                                                                                           |
| **React Router major version**       | On 7.x: RR 8 requires Node ≥ 22.22 and local Node is 22.20. Upgrading is a small change once Node is updated.                                                                                                                                                                                                        |
| **Query on language switch**         | Only the contact page's valid `?subject=` is kept. `?tab=past` on events is dropped, as before. Values typed into the contact form are lost on a language switch.                                                                                                                                                    |
| **Multi-day events**                 | Events have a single date. If multi-day events are needed, add an optional `endDate` and classify on it.                                                                                                                                                                                                             |
| **UI microcopy**                     | Nav labels, 404 text, menu labels etc. are provisional and need client review.                                                                                                                                                                                                                                       |

## Open items from the client

Final domain and DNS · company notification email · Brevo account, sending-domain DNS
and sender verification · official company
details and privacy information · social media URLs · logo files · images · founder
portrait · Finnish and English copy · **English slogan** · Live & Lauteet copy · final
contact-form subjects · first event name, image, date and teaser · privacy notice approval.

## Next stages

1. ~~Shared UI: event/service cards, listing/detail templates, events tabs with date
   classification.~~ Done in stage 2, together with services and Live & Lauteet.
2. Pages: home, first event teaser (data only), company, privacy structure.
3. ~~Contact form (Zod, Netlify Forms, honeypot) and the email functions.~~ Done in
   stage 3. Pending: external Brevo/Netlify setup and a production email test.
4. Quality: SEO and prerendering, accessibility audit, image pipeline, Netlify
   Analytics, Lighthouse.
