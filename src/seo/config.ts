import { LOCAL_SITE_URL } from './siteUrl';

/**
 * The site origin resolved at build time by `vite.config.ts` (`resolveSiteUrl`) and
 * injected as `import.meta.env.VITE_SITE_URL`. The client and the prerender bundle
 * are built with the same value. Kept apart from `siteUrl.ts`, which Node also loads.
 */
export const SITE_URL: string = import.meta.env.VITE_SITE_URL ?? LOCAL_SITE_URL;

export const SITE_NAME = 'ROKZY EVENTS';
