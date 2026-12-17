import type { Language } from '../i18n/languages';

/** Route id of the `/fi` and `/en` layout routes, for `useRouteLoaderData`. */
export const languageRouteId = (language: Language) => `language-${language}`;

export interface LanguageRouteData {
  /**
   * Today's date in Finland (`YYYY-MM-DD`) when the loader ran. For prerendered pages
   * that is the build date. It is serialised into the hydration data, so hydration
   * classifies events exactly as the server did; the browser then re-classifies with
   * its own clock (see `useFinnishToday`).
   */
  today: string;
}

/** Route `handle`: the page module behind a lazy route, used by the prerender. */
export interface PageRouteHandle {
  /** Source path relative to the project root, e.g. `src/features/events/pages/EventsPage.tsx`. */
  pageModule: string;
}
