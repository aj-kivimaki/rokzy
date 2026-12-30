import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { HomeLogoLink } from '../navigation/HomeLogoLink';
import { LanguageSwitcher } from '../navigation/LanguageSwitcher';
import { MainNav } from '../navigation/MainNav';
import { SocialLinks } from '../navigation/SocialLinks';
import styles from './MobileBottomBar.module.css';

/**
 * Fixed bottom bar for viewports < 768px. The hamburger toggles a compact
 * dropdown that opens upwards above the bar (not a full-screen overlay).
 * Closes on Escape, outside click, link activation and route change.
 * Keyboard: the button toggles with Enter/Space; while open, Tab moves from the
 * button through the menu links in order. Focus is not trapped.
 */
export function MobileBottomBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const menuId = useId();
  const containerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // The menu remembers the path it was opened on, so any navigation closes it
  // without needing an effect.
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const isOpen = openOnPath === pathname;
  const close = () => setOpenOnPath(null);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenOnPath(null);
        buttonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpenOnPath(null);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [isOpen]);

  return (
    <footer ref={containerRef} className={styles.bar} data-testid="mobile-bottom-bar">
      <HomeLogoLink />
      <div className={styles.end}>
        <SocialLinks />
        <button
          ref={buttonRef}
          type="button"
          className={styles.menuButton}
          aria-expanded={isOpen}
          aria-controls={isOpen ? menuId : undefined}
          onClick={() => setOpenOnPath(isOpen ? null : pathname)}
        >
          <span className={styles.hamburger} aria-hidden="true" data-open={isOpen} />
          <span className="visually-hidden">{isOpen ? t('menu.close') : t('menu.open')}</span>
        </button>
      </div>

      {/* Rendered after the button so Tab moves from the button into the menu links
          (disclosure pattern). It is absolutely positioned above the bar, so its DOM
          position does not affect the layout. */}
      {isOpen && (
        <div id={menuId} className={styles.menu}>
          <MainNav layout="column" onNavigate={close} />
          <div className={styles.menuLanguages}>
            <LanguageSwitcher onSwitch={close} />
          </div>
        </div>
      )}
    </footer>
  );
}
