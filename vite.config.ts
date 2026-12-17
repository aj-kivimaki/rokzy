/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { resolveSiteUrl } from './src/seo/siteUrl.ts';

// Absolute site origin for canonical URLs, hreflang, Open Graph and the sitemap:
// SITE_URL, else Netlify's URL, else a local fallback. See src/seo/siteUrl.ts.
const siteUrl = resolveSiteUrl(process.env);

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl.url),
  },
  build: {
    // The client build's manifest lets the prerender link each page's CSS/JS chunks.
    manifest: !isSsrBuild,
  },
  css: {
    modules: {
      // `Component.module.css` → camelCase class names usable as styles.someClass
      localsConvention: 'camelCaseOnly',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'netlify/**/*.test.ts', 'scripts/**/*.test.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
}));
