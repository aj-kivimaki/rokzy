import { useTranslation } from 'react-i18next';
import { Logo } from '../../../components/shared/Logo';
import styles from './HomePage.module.css';

/** Large centred logo and slogan only – no other content sections (per spec). */
export default function HomePage() {
  const { t } = useTranslation();
  return (
    <section className={styles.hero}>
      <h1 className={styles.heading}>
        <Logo size="large" />
      </h1>
      {/* The slogan is Finnish in every language version, so it is marked as such. */}
      <p className={styles.slogan} lang="fi">
        {t('brand.slogan')}
      </p>
    </section>
  );
}
