import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '../../../components/shared/PlaceholderPage';

export default function EventsPage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('nav.events')} />;
}
