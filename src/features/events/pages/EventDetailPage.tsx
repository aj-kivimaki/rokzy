import { useParams } from 'react-router';
import { PlaceholderPage } from '../../../components/shared/PlaceholderPage';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { findBySlug } from '../../../routes/slugTranslation';
import NotFoundPage from '../../notFound/pages/NotFoundPage';
import { events } from '../data/events';

/** Data-driven: unknown slugs render the 404 page. Teaser layout comes with approved content. */
export default function EventDetailPage() {
  const language = useCurrentLanguage();
  const event = findBySlug(events, language, useParams().slug);
  if (!event) return <NotFoundPage />;
  return <PlaceholderPage title={event.name[language]} />;
}
