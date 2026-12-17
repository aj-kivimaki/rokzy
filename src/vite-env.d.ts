/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Absolute site origin, injected at build time. See src/seo/siteUrl.ts. */
  readonly VITE_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
