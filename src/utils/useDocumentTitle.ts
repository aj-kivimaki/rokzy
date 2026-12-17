import { useEffect } from 'react';

const SITE_NAME = 'ROKZY EVENTS';

/** Minimal per-page title. Full SEO metadata (description, hreflang, OG) is a later stage. */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
