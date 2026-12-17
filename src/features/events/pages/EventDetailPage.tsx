import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { DetailPage } from '../../../components/content/DetailPage';
import { findBySlug } from '../../../data/content';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import NotFoundPage from '../../notFound/pages/NotFoundPage';
import { events } from '../data/events';
import { formatEventDate, formatEventTime, isPastEvent, visibleEvents } from '../eventDates';
import { eventsListPath } from '../eventTabs';
import { useFinnishToday } from '../useFinnishToday';
import styles from './EventDetailPage.module.css';

/** Data-driven event page. Unknown, untranslated or draft slugs render the 404 page. */
export default function EventDetailPage() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const today = useFinnishToday();
  const entry = findBySlug(visibleEvents(events), language, useParams().slug);
  if (!entry) return <NotFoundPage />;

  const { item, text } = entry;
  const backTab = isPastEvent(item, today) ? 'past' : 'upcoming';

  const facts = [
    {
      label: t('events.date'),
      value: <time dateTime={item.date}>{formatEventDate(item.date, language)}</time>,
    },
    ...(item.time
      ? [
          {
            label: t('events.time'),
            value: (
              <time dateTime={item.time}>
                {t('events.timeValue', { time: formatEventTime(item.time, language) })}
              </time>
            ),
          },
        ]
      : []),
    { label: t('events.location'), value: text.location },
  ];

  return (
    <DetailPage
      title={text.name}
      back={{ to: eventsListPath(language, backTab), label: t('events.backToList') }}
      image={item.image}
      facts={facts}
      paragraphs={text.description?.length ? text.description : [text.summary]}
      gallery={item.gallery}
    >
      {text.links && text.links.length > 0 && (
        <section aria-labelledby="event-links-heading">
          <h2 id="event-links-heading" className={styles.subheading}>
            {t('events.links')}
          </h2>
          <ul className={styles.links}>
            {text.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} rel="noopener noreferrer">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </DetailPage>
  );
}
