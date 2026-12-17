import { useTranslation } from 'react-i18next';
import { Logo } from '../../../components/shared/Logo';
import { useDocumentTitle } from '../../../utils/useDocumentTitle';
import styles from './HomePage.module.css';

/** Large centred logo and slogan only – no other content sections (per spec). */
export default function HomePage() {
  const { t } = useTranslation();
  useDocumentTitle();
  return (
    <section className={styles.hero}>
      <h1 className={styles.heading}>
        <Logo size="large" />
      </h1>
      <p className={styles.slogan}>{t('brand.slogan')}</p>
    </section>
  );
}
