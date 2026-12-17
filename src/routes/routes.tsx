import type { ComponentType } from 'react';
import { redirect, type RouteObject } from 'react-router';
import { todayInFinland } from '../features/events/eventDates';
import { SiteLayout } from '../components/layout/SiteLayout';
import HomePage from '../features/home/pages/HomePage';
import NotFoundPage from '../features/notFound/pages/NotFoundPage';
import i18n from '../i18n';
import type { Language } from '../i18n/languages';
import { detectInitialLanguage } from '../utils/languagePreference';
import { languageRouteId, type LanguageRouteData, type PageRouteHandle } from './languageRoute';
import { PAGE_SEGMENTS, pathFor, type PageKey } from './routeTable';

/** Sets i18next to the route's language before anything renders. The URL is the source of truth. */
async function applyLanguage(language: Language): Promise<void> {
  if (i18n.language !== language) await i18n.changeLanguage(language);
}

/**
 * Route-level code splitting. Home and 404 stay in the main bundle (first paint /
 * fallbacks). The lazily loaded pages are listed here explicitly; each route records
 * its module in `handle.pageModule`, which the prerender uses to link the page's CSS
 * and JS chunks from the Vite manifest (no unstyled flash before hydration).
 */
const pageModules = import.meta.glob<{ default: ComponentType }>([
  '../features/events/pages/EventsPage.tsx',
  '../features/events/pages/EventDetailPage.tsx',
  '../features/services/pages/ServicesPage.tsx',
  '../features/services/pages/ServiceDetailPage.tsx',
  '../features/company/pages/CompanyPage.tsx',
  '../features/contact/pages/ContactPage.tsx',
  '../features/privacy/pages/PrivacyPage.tsx',
]);

function lazyPage(file: string) {
  const load = pageModules[file];
  if (!load) throw new Error(`Unknown page module ${file}`);
  const handle: PageRouteHandle = { pageModule: file.replace(/^\.\.\//, 'src/') };
  return { handle, lazy: async () => ({ Component: (await load()).default }) };
}

function languageRoutes(language: Language): RouteObject {
  const segment = (page: Exclude<PageKey, 'home'>) => PAGE_SEGMENTS[page][language];

  return {
    id: languageRouteId(language),
    path: language,
    loader: async (): Promise<LanguageRouteData> => {
      await applyLanguage(language);
      return { today: todayInFinland() };
    },
    // The data depends only on the language, which never changes within this route
    // (switching language mounts the other language route). Skipping revalidation keeps
    // query-only navigations such as `?subject=` or `?tab=` instant. `today` only matters
    // for hydration; afterwards pages use the browser's date (useFinnishToday).
    shouldRevalidate: () => false,
    children: [
      { index: true, Component: HomePage },
      { path: segment('events'), ...lazyPage('../features/events/pages/EventsPage.tsx') },
      {
        path: `${segment('events')}/:slug`,
        ...lazyPage('../features/events/pages/EventDetailPage.tsx'),
      },
      { path: segment('services'), ...lazyPage('../features/services/pages/ServicesPage.tsx') },
      {
        path: `${segment('services')}/:slug`,
        ...lazyPage('../features/services/pages/ServiceDetailPage.tsx'),
      },
      { path: segment('company'), ...lazyPage('../features/company/pages/CompanyPage.tsx') },
      { path: segment('contact'), ...lazyPage('../features/contact/pages/ContactPage.tsx') },
      { path: segment('privacy'), ...lazyPage('../features/privacy/pages/PrivacyPage.tsx') },
      { path: '*', Component: NotFoundPage },
    ],
  };
}

export const routes: RouteObject[] = [
  {
    path: '/',
    HydrateFallback: () => null,
    children: [
      // `/` → saved preference → browser language → Finnish.
      { index: true, loader: () => redirect(pathFor(detectInitialLanguage(), 'home')) },
      {
        Component: SiteLayout,
        children: [
          languageRoutes('fi'),
          languageRoutes('en'),
          // Paths outside /fi and /en: 404 in the visitor's likely language.
          {
            path: '*',
            loader: async () => {
              await applyLanguage(detectInitialLanguage());
              return null;
            },
            Component: NotFoundPage,
          },
        ],
      },
    ],
  },
];
