import { useEffect, useRef } from 'react';
import { HomeLogoLink } from '../navigation/HomeLogoLink';
import { LanguageSwitcher } from '../navigation/LanguageSwitcher';
import { MainNav } from '../navigation/MainNav';
import { SocialLinks } from '../navigation/SocialLinks';
import styles from './DesktopFooter.module.css';

/** Custom property holding the footer's rendered height; SiteLayout reserves it below the content. */
const FOOTER_OFFSET_PROPERTY = '--footer-offset';

/** Fixed footer navigation for viewports ≥ 768px. Hidden (display: none) on mobile. */
export function DesktopFooter() {
  const footerRef = useRef<HTMLElement>(null);

  // The footer grows when its navigation wraps (e.g. longer Finnish labels at tablet
  // widths), so publish its real height to the layout instead of relying on the
  // nominal --footer-height. Without JS or ResizeObserver, the CSS fallback applies.
  useEffect(() => {
    const footer = footerRef.current;
    const layout = footer?.parentElement;
    if (!footer || !layout || typeof ResizeObserver === 'undefined') return;

    const update = () => {
      const height = Math.ceil(footer.getBoundingClientRect().height);
      if (height > 0) layout.style.setProperty(FOOTER_OFFSET_PROPERTY, `${height}px`);
      else layout.style.removeProperty(FOOTER_OFFSET_PROPERTY);
    };
    const observer = new ResizeObserver(update);
    observer.observe(footer);
    update();
    return () => {
      observer.disconnect();
      layout.style.removeProperty(FOOTER_OFFSET_PROPERTY);
    };
  }, []);

  return (
    <footer ref={footerRef} className={styles.footer} data-testid="desktop-footer">
      <HomeLogoLink />
      <MainNav layout="row" />
      <div className={styles.end}>
        <SocialLinks />
        <LanguageSwitcher />
      </div>
    </footer>
  );
}
