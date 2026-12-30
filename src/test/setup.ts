import '@testing-library/jest-dom/vitest';
import { cleanup, within } from '@testing-library/react';
import { afterEach, beforeAll, vi } from 'vitest';
import '../i18n';
import { PAGE_META_ATTRIBUTE } from '../seo/headTags';

// Netlify Function tests run in the Node environment (`@vitest-environment node`).
const isBrowser = typeof window !== 'undefined';

// jsdom does not implement scrolling; React Router's ScrollRestoration calls it.
if (isBrowser) window.scrollTo = vi.fn() as typeof window.scrollTo;

interface LazyRoute {
  lazy?: unknown;
  children?: LazyRoute[];
}

async function preloadLazyRoutes(routes: readonly LazyRoute[]): Promise<void> {
  await Promise.all(
    routes.map(async (route) => {
      if (typeof route.lazy === 'function') await route.lazy();
      if (route.children) await preloadLazyRoutes(route.children);
    }),
  );
}

/**
 * One-off, per-worker start-up costs that would otherwise land inside the first test's
 * findBy* wait (1s by default) in each file. Measured under a parallel full run:
 * - the first import of the lazy page modules (with dependencies such as Zod): ~0.4–0.5s,
 *   during which the router renders nothing;
 * - the first *ByRole query, which initialises Testing Library's ARIA role data:
 *   ~0.3–0.55s, then a few milliseconds per query.
 * Together they could exceed the wait, so a test failed with an empty DOM although the
 * app behaved correctly. Paying them here keeps test waits about rendering only.
 */
if (isBrowser) {
  beforeAll(async () => {
    // Through the routes' own loaders, so the preloaded set always matches the app.
    const { routes } = await import('../routes/routes');
    await preloadLazyRoutes(routes);

    // On a detached element, so the document is not touched.
    const element = document.createElement('div');
    element.innerHTML = '<h2>warm-up</h2>';
    within(element).getByRole('heading', { level: 2 });
  });
}

afterEach(() => {
  if (!isBrowser) return;
  cleanup();
  window.localStorage.clear();
  // The language switcher also writes the nf_lang cookie; expire it like localStorage.
  document.cookie = 'nf_lang=; Path=/; Max-Age=0';
  // The layout writes the title and metadata tags into the shared document; reset them so
  // no test can pass on a value left by an earlier one.
  document.title = '';
  document.head.querySelectorAll(`[${PAGE_META_ATTRIBUTE}]`).forEach((element) => element.remove());
});
