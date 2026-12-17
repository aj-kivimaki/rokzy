import { useParams } from 'react-router';
import { PlaceholderPage } from '../../../components/shared/PlaceholderPage';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { findBySlug } from '../../../routes/slugTranslation';
import NotFoundPage from '../../notFound/pages/NotFoundPage';
import { services } from '../data/services';

/** Data-driven: unknown slugs render the 404 page. Detail layout comes with approved content. */
export default function ServiceDetailPage() {
  const language = useCurrentLanguage();
  const service = findBySlug(services, language, useParams().slug);
  if (!service) return <NotFoundPage />;
  return <PlaceholderPage title={service.name[language]} />;
}
