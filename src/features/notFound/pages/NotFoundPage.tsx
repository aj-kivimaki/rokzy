import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Logo } from '../../../components/shared/Logo';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { pathFor } from '../../../routes/routeTable';
import { useDocumentTitle } from '../../../utils/useDocumentTitle';
import styles from './NotFoundPage.module.css';

/**
 * Branded 404. Links to the home page of the current language.
 * Note: as an SPA on Netlify this is served with HTTP 200; a real 404 status is
 * part of the SEO/prerendering stage.
 */
export default function NotFoundPage() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  useDocumentTitle(t('notFound.title'));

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
