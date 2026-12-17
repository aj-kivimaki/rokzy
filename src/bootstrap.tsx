import { createRoot, hydrateRoot, type Root, type RootOptions } from 'react-dom/client';
import {
  createBrowserRouter,
  matchRoutes,
  type DataRouter,
  type HydrationState,
  type RouteObject,
} from 'react-router';
import { App } from './App';
import i18n from './i18n';
import { isLanguage } from './i18n/languages';
import { routes } from './routes/routes';

declare global {
  interface Window {
    /** Loader data of a prerendered page, written by scripts/prerender.mjs. */
    __staticRouterHydrationData?: HydrationState;
  }
}

/**
 * Loads the lazy route modules matched by `location`, so the first client render has
 * the same components as the prerendered HTML (instead of a blank fallback).
 */
async function resolveLazyRoutes(routeObjects: RouteObject[], pathname: string): Promise<void> {
  const matches = matchRoutes(routeObjects, pathname) ?? [];
  await Promise.all(
    matches.map(async ({ route }) => {
      if (typeof route.lazy !== 'function') return;
      const resolved = await route.lazy();
      Object.assign(route, { ...resolved, lazy: undefined });
    }),
  );
}

/** Resolves once the router has run the initial loaders (or redirect). */
function whenInitialized(router: DataRouter): Promise<void> {
  if (router.state.initialized) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = router.subscribe((state) => {
      if (!state.initialized) return;
      unsubscribe();
      resolve();
    });
  });
}

/**
 * Starts the app in `container`.
 *
 * - **Prerendered pages** (hydration data present): set the language from the URL,
 *   load the matched lazy routes, then hydrate. Loaders are not re-run; their data
 *   comes from the build.
 * - **Everything else**: `/` (language detection and redirect, unchanged) and the 404
 *   pages, which Netlify serves for many different URLs. The router initialises first,
 *   then the app renders, replacing any static markup in one commit.
 */
export async function startApp(
  container: HTMLElement,
  options: Pick<RootOptions, 'onRecoverableError'> = {},
): Promise<{ router: DataRouter; root: Root }> {
  const hydrationData = window.__staticRouterHydrationData;

  if (hydrationData) {
    const language = window.location.pathname.split('/')[1];
    if (isLanguage(language) && i18n.language !== language) await i18n.changeLanguage(language);
    await resolveLazyRoutes(routes, window.location.pathname);
    const router = createBrowserRouter(routes, { hydrationData });
    const root = hydrateRoot(container, <App router={router} />, options);
    return { router, root };
  }

  const router = createBrowserRouter(routes);
  await whenInitialized(router);
  const root = createRoot(container, options);
  root.render(<App router={router} />);
  return { router, root };
}
