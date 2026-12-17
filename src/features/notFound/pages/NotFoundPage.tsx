import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Logo } from '../../../components/shared/Logo';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { pathFor } from '../../../routes/routeTable';
import styles from './NotFoundPage.module.css';

/**
 * Branded 404. Links to the home page of the current language.
 * Netlify serves the prerendered `fi/404.html`, `en/404.html` or `404.html` with HTTP
 * status 404 for unknown paths and slugs (see netlify.toml); the browser then renders
 * this component for the actual URL.
 */
export default function NotFoundPage() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();

  return (
    <section className={styles.page}>
      <Logo size="small" />
      <h1 className={styles.title}>{t('notFound.title')}</h1>
      <p>{t('notFound.body')}</p>
      <Link className={styles.link} to={pathFor(language, 'home')}>
        {t('notFound.homeLink')}
      </Link>
    </section>
  );
}
