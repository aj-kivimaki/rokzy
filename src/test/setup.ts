import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '../i18n';

// Netlify Function tests run in the Node environment (`@vitest-environment node`).
const isBrowser = typeof window !== 'undefined';

// jsdom does not implement scrolling; React Router's ScrollRestoration calls it.
if (isBrowser) window.scrollTo = vi.fn() as typeof window.scrollTo;

afterEach(() => {
  if (!isBrowser) return;
  cleanup();
  window.localStorage.clear();
});
