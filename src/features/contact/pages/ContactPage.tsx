import { useTranslation } from 'react-i18next';
import { ContentPage } from '../../../components/shared/ContentPage';
import { ContactForm } from '../components/ContactForm';

export default function ContactPage() {
  const { t } = useTranslation();
  return (
    <ContentPage title={t('nav.contact')}>
      <ContactForm />
    </ContentPage>
  );
}
