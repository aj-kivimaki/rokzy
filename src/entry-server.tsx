/**
 * Prerender entry, built with `vite build --ssr` and used only by
 * scripts/prerender.mjs at build time. It is never deployed or run on a server.
 */
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import {
  createStaticHandler,
  createStaticRouter,
  matchRoutes,
  StaticRouterProvider,
  type HydrationState,
} from 'react-router';
import i18n from './i18n';
import { isLanguage, type Language } from './i18n/languages';
import type { PageRouteHandle } from './routes/languageRoute';
import { routes } from './routes/routes';
import { SITE_URL } from './seo/config';
import { getPageMeta, type PageMeta } from './seo/pageMeta';

export { SITE_URL } from './seo/config';
export { renderHeadTags } from './seo/headTags';
export { getRootMeta } from './seo/pageMeta';
export { listPagePaths, NOT_FOUND_RENDER_PATHS, outputFileFor } from './seo/routeInventory';
export { buildRobotsTxt, buildSitemap } from './seo/sitemap';

export interface RenderedPage {
  path: string;
  language: Language;
  meta: PageMeta;
  /** Markup for inside `<div id="root">`. */
  appHtml: string;
  /** Loader data for `window.__staticRouterHydrationData`. */
  hydrationData: HydrationState;
  /** Source paths of the lazy page modules this page uses (for CSS/JS preloading). */
  pageModules: string[];
}

const handler = createStaticHandler(routes);

/** Renders one path exactly as the browser router would. Run sequentially (shared i18n). */
export async function renderPage(path: string): Promise<RenderedPage> {
  const context = await handler.query(new Request(new URL(path, SITE_URL)));
  if (context instanceof Response) {
    throw new Error(`Prerender of ${path} returned a ${context.status} response (redirect?)`);
  }

  const router = createStaticRouter(handler.dataRoutes, context);
  const appHtml = renderToString(
    <StrictMode>
      <StaticRouterProvider router={router} context={context} hydrate={false} />
    </StrictMode>,
  );

  const language = isLanguage(i18n.language) ? i18n.language : 'fi';
  const pageModules = (matchRoutes(routes, path) ?? []).flatMap(({ route }) => {
    const handle = route.handle as PageRouteHandle | undefined;
    return handle?.pageModule ? [handle.pageModule] : [];
  });

  return {
    path,
    language,
    meta: getPageMeta(path, language),
    appHtml,
    hydrationData: {
      loaderData: context.loaderData,
      actionData: context.actionData,
      errors: context.errors,
    },
    pageModules,
  };
}
