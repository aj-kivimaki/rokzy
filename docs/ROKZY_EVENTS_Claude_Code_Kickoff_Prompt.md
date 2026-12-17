# Claude Code Kickoff Prompt – ROKZY EVENTS

Act as a senior React/TypeScript engineer and help implement the ROKZY EVENTS website according to the requirements below.

## Before writing code

1. Inspect the existing repository and Git status. Do not overwrite existing work.
2. If the repository is empty, initialise a React + TypeScript + Vite application.
3. First provide a concise implementation plan and explain key technical decisions.
4. Read the requirements specification and technical implementation plan in the repository if available. If not, follow this prompt.
5. Do not build the entire website in one enormous change. Work in small, testable increments.

## Project goals and scope

Build one React application and one Netlify deployment.
- Company website target launch: 1 January 2027.
- Expanded event website target launch: 1 February 2027.
- GitHub repository: `rokzy` (public).
- Hosting: Netlify.
- One `.com` domain. The event website remains under the same domain for now.
- Both websites belong to the same application.

The MVP has no CMS, database, user accounts or separate global state-management library.

## Technology stack

- React + TypeScript + Vite.
- React Router with `createBrowserRouter`.
- i18next + react-i18next.
- CSS Modules.
- React Hooks (`useState`, `useContext`, `useReducer` where appropriate).
- Zod for form validation.
- Netlify Forms for form reception.
- Netlify Functions + an email service for the custom sender confirmation. The provider will be selected later; do not hardcode one.
- Netlify Web Analytics.
- Vitest, React Testing Library and Playwright.
- ESLint, Prettier, TypeScript strict mode, Husky and lint-staged.
- GitHub Actions.

## Routes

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

At `/`, check the saved language preference in `localStorage` first. If absent, check the browser language. Finnish -> `/fi`; English -> `/en`; other languages -> `/fi`.

When changing language, preserve the current page if an equivalent route exists. Otherwise redirect to the selected language's home page. Avoid redirect loops and invalid route assumptions.

## Website behaviour

- Home: large centred logo and slogan, no additional content sections. Navigation and social links are in the fixed bottom area.
- Desktop: fixed footer with small logo, navigation links, social icons and language switcher.
- Mobile: fixed bottom bar with logo, social icons and hamburger button. The hamburger opens a compact dropdown above the bottom bar, not a full-screen overlay. Include navigation and language selection. Add enough bottom padding so content is not obscured.
- Events: two tabs, “Upcoming events” and “Past events”. Upcoming is selected by default. Sort upcoming events nearest first and classify past events by date.
- Event cards: image and event name; the whole card is clickable. In January, the first event detail page is a teaser. Do not invent event details.
- Services: image cards in client-defined order; whole card is clickable.
- Live & Lauteet is the first service. Its “Enquire and book” CTA links to the contact page and preselects the subject as `Live & Lauteet`.
- Company page: introduce the company and founder. Do not invent content, photos, references or company details.
- Contact form: name (required), email (required), phone (optional), subject (required dropdown), message (required). Initial subject options: Live & Lauteet, General enquiry and Other service enquiry. Keep options configurable.
- When arriving from Live & Lauteet, preselect that subject but allow the visitor to change it.
- Provide accessible form success and error states.
- 404 page: use the brand identity and link to `/fi` or `/en` according to the current language.
- Privacy notice: create Finnish and English page structures with clearly labelled placeholders until company information is confirmed.

## Visual identity

- Black background, white text, dark rose/burgundy accent.
- Helvetica, with Arial/sans-serif fallback.
- Minimalist, dark and elegant.
- The logo is central. Do not invent or redraw a replacement logo; use a clearly labelled placeholder until the real client asset is available.
- Social icons are white on transparent backgrounds, without white tiles; hover uses the rose accent.
- Card images use 16:9 and `object-fit: cover`; allow individual image positioning.
- Card hover: subtle image zoom and rose accent. Do not rely on hover on mobile.
- Subtle page fade transitions; respect `prefers-reduced-motion`.
- Use CSS Modules and global CSS custom properties for design tokens.
- Do not add a CSS framework or unnecessary UI libraries.

## Images and content

The client supplies logos, images and all copy in Finnish and English. Do not use random stock images or invent final copy. Use clearly labelled placeholders when needed. Use modern image formats and responsive sizes. Lazy-load lower-page images, but not essential above-the-fold content. Keep content in data files rather than duplicating it in components. Event and service listing/detail pages must be data-driven and reusable.

## Contact form and email

Netlify Forms receives submissions and sends the company an email notification.

The sender must also receive an automatic confirmation email containing:

> Thank you for contacting us. We have received your message and will get back to you as soon as possible.

Include the selected subject and the complete submitted message. Email design: light main content, dark footer, ROKZY EVENTS logo and slogan in the rose brand colour.

Netlify Forms alone does not implement this custom sender confirmation. Design a Netlify Function interface and email-provider adapter, but do not select or hardcode the provider until a decision is made. Document provider setup and environment variables.

Ensure server-side validation, HTML escaping of user input, spam protection, appropriate error states and protection against duplicate confirmations caused by retries. Never put API keys in client code or commit them.

## SEO, accessibility and performance

- WCAG 2.2 AA target: semantic HTML, keyboard navigation, visible focus, contrast, accessible forms, alt text, touch targets and reduced-motion support.
- SEO: page title, meta description, hreflang, sitemap.xml, robots.txt, Open Graph and canonical URLs where appropriate.
- Evaluate Vite SPA indexability. Do not assume client-side metadata alone is sufficient. Investigate lightweight prerendering before adding a full SSR framework.
- Lighthouse Performance target >=90 on mobile and desktop. Do not compromise accessibility or usability to chase the score.
- Consider Core Web Vitals.

## Testing and code quality

Vitest: event date classification/sorting, language logic, validation and utilities.

React Testing Library: navigation, language switcher, cards, mobile menu, form validation and states.

Playwright: Finnish/English routes, root redirect, direct navigation and refresh, mobile navigation, event/service journeys, contact form, 404 and responsive layouts.

Use ESLint, Prettier, TypeScript strict mode, Husky and lint-staged. GitHub Actions should run type checks, lint, unit/component tests and Playwright in suitable CI jobs.

Do not claim tests pass unless you have actually run them.

## First task: implement only the technical foundation

1. Inspect the repository and current Git status.
2. If needed, initialise a Vite React TypeScript project.
3. Install and configure React Router, i18next, CSS Modules conventions, ESLint, Prettier, Vitest, React Testing Library and Playwright.
4. Enable TypeScript strict mode.
5. Create the proposed folder structure.
6. Implement route foundations, Finnish/English root redirect and saved language preference.
7. Implement a minimal `SiteLayout`, desktop footer and mobile bottom bar/dropdown menu.
8. Add simple placeholder pages for all defined routes and a 404 page.
9. Add basic design tokens and responsive styles.
10. Add initial tests for routing and language selection.
11. Add the Netlify SPA rewrite.
12. Add a README with local development, test and build commands.

Do not implement the complete form/email system yet and do not invent client content. Create a clear structure for these later tasks and document open decisions.

## Working method

- Make small, logical changes.
- Keep components and files straightforward.
- Avoid unnecessary abstractions.
- Use proper TypeScript types; avoid `any` unless compelling.
- After each stage, run the relevant build and tests.
- At the end, report exactly what you created, what you tested, which commands you ran and what remains open.
- Do not commit or push unless explicitly asked.
- Do not guess missing client information.

Begin by inspecting the repository and presenting the implementation plan. Then implement the first stage.
