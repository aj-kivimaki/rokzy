import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useCurrentLanguage } from '../../i18n/useCurrentLanguage';
import { applyHeadTags } from '../../seo/headTags';
import { getPageMeta } from '../../seo/pageMeta';
import { DesktopFooter } from './DesktopFooter';
import { MobileBottomBar } from './MobileBottomBar';
import styles from './SiteLayout.module.css';

/**
 * Shared shell for every page (both languages and 404). It stays mounted across
 * language switches, so focus and scroll handling are continuous.
 */
export function SiteLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  const language = useCurrentLanguage();

  // Title, description, robots, canonical, hreflang and Open Graph for the current
  // page. Prerendered pages already have the same tags; this keeps them correct after
  // client-side navigation.
  useEffect(() => {
    applyHeadTags(getPageMeta(pathname, language));
  }, [pathname, language]);

  // Move focus to the new page's content after client-side navigation so screen
  // reader and keyboard users start from the top of the new page.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className={styles.layout}>
      <a href="#main" className={styles.skipLink}>
        {t('skipLink')}
      </a>
      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
        <div key={pathname} className={styles.page}>
          <Outlet />
        </div>
      </main>
      <DesktopFooter />
      <MobileBottomBar />
      <ScrollRestoration />
    </div>
  );
}
