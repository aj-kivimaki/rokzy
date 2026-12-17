import { HomeLogoLink } from '../navigation/HomeLogoLink';
import { LanguageSwitcher } from '../navigation/LanguageSwitcher';
import { MainNav } from '../navigation/MainNav';
import { SocialLinks } from '../navigation/SocialLinks';
import styles from './DesktopFooter.module.css';

/** Fixed footer navigation for viewports ≥ 768px. Hidden (display: none) on mobile. */
export function DesktopFooter() {
  return (
    <footer className={styles.footer} data-testid="desktop-footer">
      <HomeLogoLink />
      <MainNav layout="row" />
      <div className={styles.end}>
        <SocialLinks />
        <LanguageSwitcher />
      </div>
    </footer>
  );
}
