import { MediaCard } from '../../../components/content/MediaCard';
import type { LocalizedEntry } from '../../../data/content';
import type { Language } from '../../../i18n/languages';
import { detailPathFor } from '../../../routes/routeTable';
import type { EventItem } from '../data/events';
import { formatEventDate } from '../eventDates';

interface EventCardProps {
  entry: LocalizedEntry<EventItem>;
  language: Language;
}

/** Image, name and date; the whole card links to the event page. */
export function EventCard({ entry: { item, text }, language }: EventCardProps) {
  return (
    <MediaCard
      to={detailPathFor(language, 'events', text.slug)}
      title={text.name}
      image={item.image}
      meta={<time dateTime={item.date}>{formatEventDate(item.date, language)}</time>}
    />
  );
}
