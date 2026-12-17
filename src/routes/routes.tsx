import type { ComponentType } from 'react';
import { redirect, type RouteObject } from 'react-router';
import { SiteLayout } from '../components/layout/SiteLayout';
import HomePage from '../features/home/pages/HomePage';
import NotFoundPage from '../features/notFound/pages/NotFoundPage';
import i18n from '../i18n';
import type { Language } from '../i18n/languages';
import { detectInitialLanguage } from '../utils/languagePreference';
import { PAGE_SEGMENTS, pathFor, type PageKey } from './routeTable';

/** Sets i18next to the route's language before anything renders. The URL is the source of truth. */
async function applyLanguage(language: Language): Promise<null> {
  if (i18n.language !== language) await i18n.changeLanguage(language);
  return null;
}

/** Route-level code splitting. Home and 404 stay in the main bundle (first paint / fallbacks). */
const lazyPage = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
});

function languageRoutes(language: Language): RouteObject {
  const segment = (page: Exclude<PageKey, 'home'>) => PAGE_SEGMENTS[page][language];

  return {
    path: language,
    loader: () => applyLanguage(language),
    children: [
      { index: true, Component: HomePage },
      {
        path: segment('events'),
        lazy: lazyPage(() => import('../features/events/pages/EventsPage')),
      },
      {
        path: `${segment('events')}/:slug`,
        lazy: lazyPage(() => import('../features/events/pages/EventDetailPage')),
      },
      {
        path: segment('services'),
        lazy: lazyPage(() => import('../features/services/pages/ServicesPage')),
      },
      {
        path: `${segment('services')}/:slug`,
        lazy: lazyPage(() => import('../features/services/pages/ServiceDetailPage')),
      },
      {
        path: segment('company'),
        lazy: lazyPage(() => import('../features/company/pages/CompanyPage')),
      },
      {
        path: segment('contact'),
        lazy: lazyPage(() => import('../features/contact/pages/ContactPage')),
      },
      {
        path: segment('privacy'),
        lazy: lazyPage(() => import('../features/privacy/pages/PrivacyPage')),
      },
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
            loader: () => applyLanguage(detectInitialLanguage()),
            Component: NotFoundPage,
          },
        ],
      },
    ],
  },
];
