import { useTranslation } from 'react-i18next';
import { CardGrid } from '../../../components/content/CardGrid';
import { EmptyState } from '../../../components/content/EmptyState';
import { ContentPage } from '../../../components/shared/ContentPage';
import { localizeAll } from '../../../data/content';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { ServiceCard } from '../components/ServiceCard';
import { services } from '../data/services';
import { sortServices } from '../serviceOrder';
import styles from './ServicesPage.module.css';

export default function ServicesPage() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const entries = localizeAll(sortServices(services), language);

  return (
    <ContentPage title={t('nav.services')}>
      {entries.length === 0 ? (
        <EmptyState>{t('services.empty')}</EmptyState>
      ) : (
        <CardGrid
          items={entries}
          getKey={(entry) => entry.item.id}
          renderItem={(entry) => <ServiceCard entry={entry} language={language} />}
        />
      )}
      <p className={styles.note}>{t('services.developmentNote')}</p>
    </ContentPage>
  );
}
