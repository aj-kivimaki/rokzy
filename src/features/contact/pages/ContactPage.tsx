import { useTranslation } from 'react-i18next';
import { ContentPage } from '../../../components/shared/ContentPage';
import { PlaceholderNotice } from '../../../components/shared/PlaceholderNotice';
import { ContactSubjectField } from '../components/ContactSubjectField';

export default function ContactPage() {
  const { t } = useTranslation();
  return (
    <ContentPage title={t('nav.contact')}>
      <ContactSubjectField />
      <PlaceholderNotice />
    </ContentPage>
  );
}
