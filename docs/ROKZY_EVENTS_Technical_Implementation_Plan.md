# ROKZY EVENTS – Technical Implementation Plan

**Version:** 1.0  
**Date:** 26 November 2026  
**Repository:** `rokzy-events` (public)  
**Hosting:** Netlify

## 1. Technology stack

| Area | Technology |
|---|---|
| Frontend | React |
| Language | TypeScript |
| Build tool | Vite |
| Routing | React Router – `createBrowserRouter` |
| Translations | i18next + react-i18next |
| Styling | CSS Modules |
| Global styles | CSS custom properties / design tokens |
| State | React Hooks |
| Form validation | Zod |
| Form reception | Netlify Forms |
| Email automation | Netlify Functions + email service |
| Hosting | Netlify |
| Version control | Git + GitHub |
| Testing | Vitest, React Testing Library, Playwright |
| Linting | ESLint |
| Formatting | Prettier |
| Git hooks | Husky + lint-staged |
| CI/CD | GitHub Actions + Netlify |

Do not add Zustand or another separate state-management library to the first release.

## 2. GitHub and Netlify

- One public repository: `rokzy-events`.
- Connect the repository directly to Netlify.
- Pushes/merges to the production branch trigger production deployments.
- Pull requests create Netlify Deploy Previews.
- Netlify provides HTTPS and domain configuration once domain details are available.
- Configure an SPA rewrite so direct navigation and refresh work on nested React Router routes.
- Never commit secrets. Use `.env.example` for variable names, `.env` locally and Netlify environment variables in deployed environments.
- API keys and email credentials must never be exposed in frontend code.

## 3. Proposed project structure

```text
rokzy-events/
├── public/
│   ├── images/
│   ├── logos/
│   ├── fonts/
│   ├── favicon.ico
│   └── robots.txt
├── src/
│   ├── components/
│   │   ├── layout/
│   │   ├── navigation/
│   │   └── shared/
│   ├── features/
│   │   ├── company/
│   │   │   ├── pages/
│   │   │   ├── components/
│   │   │   └── data/
│   │   └── events/
│   │       ├── pages/
│   │       ├── components/
│   │       └── data/
│   ├── services/
│   ├── i18n/
│   │   └── locales/
│   │       ├── fi/
│   │       └── en/
│   ├── data/
│   ├── routes/
│   ├── styles/
│   ├── utils/
│   ├── App.tsx
│   └── main.tsx
├── netlify/
│   └── functions/
├── tests/
│   ├── e2e/
│   └── fixtures/
├── .github/
│   └── workflows/
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

This is a starting point. Refine it during implementation, avoiding unnecessary complexity.

## 4. Routing

Use React Router's `createBrowserRouter`.

Finnish:
- `/fi`
- `/fi/tapahtumat`
- `/fi/tapahtumat/:slug`
- `/fi/palvelut`
- `/fi/palvelut/:slug`
- `/fi/yritys`
- `/fi/yhteydenotto`
- `/fi/tietosuoja`

English:
- `/en`
- `/en/events`
- `/en/events/:slug`
- `/en/services`
- `/en/services/:slug`
- `/en/company`
- `/en/contact`
- `/en/privacy`

At `/`, check saved `localStorage` preference first, then browser language. Finnish is the fallback. Preserve the current page when an equivalent route exists in the other language; otherwise redirect to that language's home page. Unknown routes render the custom 404.

Add the Netlify SPA rewrite for nested routes.

## 5. Internationalisation

Use i18next with separate namespaces/files, for example:

```text
src/i18n/
├── index.ts
└── locales/
    ├── fi/
    │   ├── common.json
    │   ├── company.json
    │   ├── services.json
    │   └── events.json
    └── en/
        ├── common.json
        ├── company.json
        ├── services.json
        └── events.json
```

Do not hardcode interface copy throughout components. Do not invent final English translations for content not yet supplied by the client; use clearly labelled placeholders or TODOs.

## 6. Content data

The first release has no CMS or database. Store events and services in dedicated data files.

Event data should include at least:
- Slug.
- Finnish and English name.
- Image path and alt text.
- Event date.
- Teaser/detail content.

Classify upcoming and past events based on dates; sort upcoming events nearest first.

Service data should include:
- Slug.
- Finnish and English name.
- Image path and alt text.
- Display order.
- Content in both languages.

Use reusable listing and detail page templates. Do not invent events or services. Add Live & Lauteet and the first event teaser only when approved content/assets are available.

## 7. Shared components

Potential shared components:
- `SiteLayout`
- `DesktopFooter`
- `MobileBottomBar`
- `MobileDropdownMenu`
- `LanguageSwitcher`
- `EventCard`
- `ServiceCard`
- `ListingPage`
- `DetailPage`
- `ContactForm`
- `NotFoundPage`
- `SEOHead` or equivalent metadata solution

Use semantic HTML. Ensure the fixed footer never obscures content.

## 8. Styling and design system

Use CSS Modules for component styles and global CSS custom properties for design tokens.

Example starting point:

```css
:root {
  --color-background: #000000;
  --color-text: #ffffff;
  --color-accent: #8f3f63;
  --color-accent-hover: #c16b8c;
  --font-family-base: Helvetica, Arial, sans-serif;
  --transition-fast: 180ms ease;
}
```

Final colour values must be checked against the client's logo and design material. Respect `prefers-reduced-motion`. Do not add a CSS framework or UI library without a clear reason.

## 9. Contact form and email

Use Netlify Forms to receive submissions. Fields: name (required), email (required), phone (optional), subject (required), message (required).

Use Zod validation on the client and validate again server-side where the email function processes the submission. Use Netlify honeypot and spam protection, with accessible error and success states.

### Company notification
Configure Netlify Forms to notify the company's designated email address. The notification subject should be based on the selected form subject.

### Sender confirmation
Netlify Forms alone does not provide the required custom sender confirmation. Implement a Netlify Function using an external email service. The provider has not been selected, so create a small adapter/interface and do not hardcode a provider.

The confirmation email must include:

> Thank you for contacting us. We have received your message and will get back to you as soon as possible.

It must also include the selected subject and the complete message submitted by the visitor.

Email layout: light main content, dark footer, ROKZY EVENTS logo and slogan in the rose brand colour.

Security and reliability:
- Store credentials in Netlify environment variables.
- Never expose API keys in frontend code.
- Escape user-supplied content before inserting it into HTML email.
- Do not treat user input as trusted HTML.
- Protect the function against abuse.
- Consider idempotency/duplicate handling so retries do not send multiple confirmations.
- Do not report email success until the provider confirms successful acceptance.

## 10. Privacy and analytics

Use Netlify Web Analytics for basic analytics. Do not add marketing pixels or advertising trackers. Use `localStorage` for the language preference.

The privacy notice must accurately document the data controller, purposes and legal basis, retention periods, recipients/service providers, data-subject rights and relevant international transfers.

Verify the privacy requirements of the actual services used. Do not assume a cookie banner is unnecessary; assess the final implementation.

## 11. Testing

### Vitest
- Event date classification and sorting.
- Language-selection logic.
- Validation and utility functions.

### React Testing Library
- Navigation and language switcher.
- Event/service cards.
- Mobile menu.
- Contact form validation and states.

### Playwright
- Finnish and English routes.
- Root language redirect.
- Direct route navigation and refresh.
- Mobile navigation.
- Event and service journeys.
- Contact form flow.
- 404 page.
- Responsive layouts.

Test email delivery in a test environment or with a mock; automated tests must not send real customer emails.

### GitHub Actions
Run dependency installation, TypeScript checks, ESLint, Vitest and Playwright in suitable CI jobs.

## 12. Performance

- Lighthouse Performance target: at least 90 on mobile and desktop.
- Consider Core Web Vitals.
- Lazy-load routes and images where appropriate.
- Use responsive images and modern formats such as WebP.
- Do not lazy-load essential above-the-fold imagery.
- Avoid unnecessary dependencies and heavy animations.
- Measure in a production-like environment.

The Lighthouse score is a target, not a guarantee in every environment.

## 13. SEO

Provide page-specific title and meta description, Open Graph metadata, `hreflang`, `sitemap.xml`, `robots.txt` and canonical URLs where appropriate.

Assess whether the Vite SPA is sufficiently indexable in practice. Do not assume client-side metadata alone is sufficient. If needed, consider lightweight prerendering before introducing a larger SSR architecture.

## 14. Accessibility

Target WCAG 2.2 AA. Test keyboard navigation, visible focus, contrast, accessible forms and errors, semantic HTML, mobile menu accessibility, reduced-motion support and touch target sizes.

## 15. Development phases

1. **Project foundation:** GitHub, Vite, React, TypeScript, Router, i18n, CSS Modules, linting, tests and Netlify.
2. **Shared interface:** design tokens, desktop footer, mobile bar/menu, language switcher, responsive layout and 404.
3. **Company website:** home, events listing/teaser, services, Live & Lauteet, company, contact and privacy pages.
4. **Form/email:** Netlify Forms, validation, spam protection, company notification and sender confirmation.
5. **Quality:** SEO, accessibility, image optimisation, analytics and Lighthouse.
6. **January release:** test, review Deploy Preview and publish.
7. **February expansion:** extend event pages and publish the expanded event website.

## 16. Open items

The client must supply or confirm:
- Final `.com` domain and DNS details.
- Company email address for form notifications.
- Email service provider for sender confirmations.
- Official company details and privacy information.
- Social media URLs.
- Final logo and image assets.
- Founder portrait.
- Finnish and English copy.
- English slogan.
- Final Live & Lauteet copy.
- Final contact-form subject options.
- First event name, image, date and teaser copy.
- Approval of the privacy notice.

Do not block the technical foundation on missing content. Use clearly labelled placeholders.

## 17. First release scope

January release: home, events listing and first teaser, services listing, Live & Lauteet, company, contact, privacy notice, Finnish and English versions, navigation, analytics, SEO and 404.

February: expand the event website in the same application and under the same domain.

A CMS, database and user accounts are not part of the first release.
