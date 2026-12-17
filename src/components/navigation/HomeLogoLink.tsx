import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useCurrentLanguage } from '../../i18n/useCurrentLanguage';
import { pathFor } from '../../routes/routeTable';
import { Logo } from '../shared/Logo';
import styles from './HomeLogoLink.module.css';

export function HomeLogoLink() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  return (
    <Link to={pathFor(language, 'home')} className={styles.link} aria-label={t('brand.homeLink')}>
      <Logo size="small" decorative />
    </Link>
  );
}
