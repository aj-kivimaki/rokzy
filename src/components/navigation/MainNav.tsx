import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useCurrentLanguage } from '../../i18n/useCurrentLanguage';
import { pathFor, type PageKey } from '../../routes/routeTable';
import styles from './MainNav.module.css';

/**
 * Shared by the desktop footer and the mobile menu. The privacy notice is deliberately
 * not listed: it is linked from the note under the contact form (route unchanged).
 */
const NAV_ITEMS = [
  'events',
  'services',
  'company',
  'contact',
] as const satisfies readonly PageKey[];

interface MainNavProps {
  layout: 'row' | 'column';
  onNavigate?: () => void;
}

export function MainNav({ layout, onNavigate }: MainNavProps) {
  const { t } = useTranslation();
  const language = useCurrentLanguage();

  return (
    <nav aria-label={t('nav.label')}>
      <ul className={`${styles.list} ${styles[layout]}`}>
        {NAV_ITEMS.map((page) => (
          <li key={page}>
            <NavLink
              to={pathFor(language, page)}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
              onClick={onNavigate}
            >
              {t(`nav.${page}`)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
