import { useTranslation } from 'react-i18next';
import { PlaceholderPage } from '../../../components/shared/PlaceholderPage';

export default function ContactPage() {
  const { t } = useTranslation();
  return <PlaceholderPage title={t('nav.contact')} />;
}
