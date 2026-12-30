import { MediaCard } from '../../../components/content/MediaCard';
import type { LocalizedEntry } from '../../../data/content';
import type { Language } from '../../../i18n/languages';
import { detailPathFor } from '../../../routes/routeTable';
import type { ServiceItem } from '../data/services';

interface ServiceCardProps {
  entry: LocalizedEntry<ServiceItem>;
  language: Language;
}

/** Image, name and short description; the whole card links to the service page. */
export function ServiceCard({ entry: { item, text }, language }: ServiceCardProps) {
  return (
    <MediaCard
      to={detailPathFor(language, 'services', text.slug)}
      title={text.name}
      subtitle={text.tagline}
      image={item.image}
      summary={text.summary}
    />
  );
}
