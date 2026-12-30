import { useTranslation } from 'react-i18next';
import { ContentPage } from '../../../components/shared/ContentPage';
import styles from './CompanyPage.module.css';

export default function CompanyPage() {
  const { t } = useTranslation();
  return (
    <ContentPage title={t('nav.company')}>
      <div className={styles.content}>
        <h2 className={styles.founder}>{t('company.founderName')}</h2>
        <p>{t('company.founderRole')}</p>
        <p>{t('company.about')}</p>
        <p>{t('company.idea')}</p>
        {/* The slogan is Finnish in every language version, so it is marked as such. */}
        <p className={styles.slogan} lang="fi">
          {t('brand.slogan')}
        </p>
      </div>
    </ContentPage>
  );
}
