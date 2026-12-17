# ROKZY EVENTS

Bilingual (Finnish/English) company and event website for ROKZY EVENTS: one React
application, deployed to Netlify.

- Company website target launch: **1 January 2027**
- Expanded event website target launch: **1 February 2027**

Requirements and plan: [`docs/`](docs/).

> **Status: technical foundation (stage 1).** Routing, language handling, layout and
> navigation are in place. All page content is **placeholder**. No client copy, logo,
> images or social links have been added yet.

## Tech stack

React 19 · TypeScript (strict) · Vite · React Router (`createBrowserRouter`) ·
i18next/react-i18next · CSS Modules + CSS custom properties · Vitest + React Testing
Library · Playwright · ESLint · Prettier · Husky + lint-staged · GitHub Actions · Netlify.

Zod, Netlify Forms and Netlify Functions are planned for the form/email stage.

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
│   └── shared/        Logo (placeholder), PlaceholderPage, PlaceholderNotice
├── features/
│   ├── home/ events/ services/ company/ contact/ privacy/ notFound/
│   │   ├── pages/     route components
│   │   └── data/      content data files (events, services)
├── data/              shared content types, social links
├── i18n/              i18next setup, languages, locales/{fi,en}/common.json
├── routes/            routes.tsx, routeTable.ts (localised paths), slugTranslation.ts
├── styles/            tokens.css (design tokens), global.css
├── test/              Vitest setup and helpers
└── utils/             language preference, document title
tests/e2e/             Playwright specs
netlify/functions/     (form/email stage, see its README)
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

Content lives in data files, not components:

- `src/features/events/data/events.ts`: `EventItem[]`: per-language slug and name,
  image (with per-language alt and optional `objectPosition` for 16:9 cropping),
  ISO date and teaser.
- `src/features/services/data/services.ts`: `ServiceItem[]`, with `order` for the
  client-defined order.
- `src/data/socialLinks.ts`: social profiles. Icons render only when entries exist.
- UI strings: `src/i18n/locales/{fi,en}/common.json`. A unit test enforces that both
  languages define the same keys. There is no silent fallback to Finnish.

Both data arrays are **deliberately empty**. Add entries only with client-approved
content.

## Design tokens

`src/styles/tokens.css` holds colours, type, spacing, bar heights and transitions.
Colours are provisional until checked against the final logo. Contrast notes:

- `--color-accent` `#8f3f63` is about 3.1:1 on black. Use it for decoration, borders
  and large text only.
- `--color-accent-strong` `#c16b8c` is about 5.7:1. Use it for text, hover and focus.

Hover styles are wrapped in `@media (hover: hover)`, so touch devices do not depend on
them. `prefers-reduced-motion` disables the page fade and menu animation.

## Environment variables

See [`.env.example`](.env.example). No variables are needed yet. Email credentials will
be used only by Netlify Functions, set in Netlify's environment variables, and never
committed or exposed to client code.

## Open decisions

| Decision                            | Current behaviour / proposal                                                                                                                                                                                                                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SPA indexability / prerendering** | Not done yet. Every route currently serves the same `index.html` (one `<title>`, HTTP 200 for 404s). Proposal for the SEO stage: build-time static prerender of the 16 known routes, each with its own title, description, canonical, hreflang and OG tags, plus a real `404.html`. Evaluate before considering SSR. |
| **Browser language detection**      | Only the _primary_ browser language is used, per spec. A visitor with `["sv", "en"]` gets Finnish. Alternative: the first supported language in the list.                                                                                                                                                            |
| **Email provider**                  | Not selected. The function will use a provider adapter interface (see `netlify/functions/README.md`).                                                                                                                                                                                                                |
| **Idempotency storage**             | Depends on the provider (native idempotency keys vs. Netlify Blobs).                                                                                                                                                                                                                                                 |
| **Privacy link in main nav**        | Currently the last nav item. It could move to a secondary position.                                                                                                                                                                                                                                                  |
| **Cookie banner**                   | Needs assessment against the final setup (Netlify Analytics, `localStorage` language preference). Not assumed unnecessary.                                                                                                                                                                                           |
| **React Router major version**      | On 7.x: RR 8 requires Node ≥ 22.22 and local Node is 22.20. Upgrading is a small change once Node is updated.                                                                                                                                                                                                        |
| **UI microcopy**                    | Nav labels, 404 text, menu labels etc. are provisional and need client review.                                                                                                                                                                                                                                       |

## Open items from the client

Final domain and DNS · company notification email · email provider · official company
details and privacy information · social media URLs · logo files · images · founder
portrait · Finnish and English copy · **English slogan** · Live & Lauteet copy · final
contact-form subjects · first event name, image, date and teaser · privacy notice approval.

## Next stages

1. Shared UI: event/service cards, listing/detail templates, events tabs with date
   classification.
2. Pages: home, events and first teaser, services and Live & Lauteet, company,
   privacy structure.
3. Contact form (Zod, Netlify Forms, honeypot, subject preselection) and the sender
   confirmation function.
4. Quality: SEO and prerendering, accessibility audit, image pipeline, Netlify
   Analytics, Lighthouse.
