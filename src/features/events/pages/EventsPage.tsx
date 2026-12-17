import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { CardGrid } from '../../../components/content/CardGrid';
import { EmptyState } from '../../../components/content/EmptyState';
import { ContentPage } from '../../../components/shared/ContentPage';
import { Tabs } from '../../../components/shared/Tabs';
import { localizeAll } from '../../../data/content';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { EventCard } from '../components/EventCard';
import { events, type EventItem } from '../data/events';
import { classifyEvents, todayInFinland } from '../eventDates';
import { EVENT_TAB_PARAM, parseEventTab, type EventTab } from '../eventTabs';

export default function EventsPage() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = parseEventTab(searchParams.get(EVENT_TAB_PARAM));

  // Local state responds instantly; the URL (`?tab=past`) is kept in sync so the tab
  // survives refresh and the back button. If the URL changes from outside (e.g. the
  // "Events" nav link while on ?tab=past), the URL wins.
  const [selected, setSelected] = useState(urlTab);
  const [lastUrlTab, setLastUrlTab] = useState(urlTab);
  if (urlTab !== lastUrlTab) {
    setLastUrlTab(urlTab);
    setSelected(urlTab);
  }

  // Classified on every render: cheap, and always correct relative to today.
  const { upcoming, past } = classifyEvents(events, todayInFinland());

  const selectTab = (tab: EventTab) => {
    setSelected(tab);
    // Client-side URL update only: no reload, no new history entry, no scroll jump.
    setSearchParams(tab === 'past' ? { [EVENT_TAB_PARAM]: 'past' } : {}, {
      replace: true,
      preventScrollReset: true,
    });
  };

  const panel = (items: EventItem[], emptyText: string) => {
    const entries = localizeAll(items, language);
    if (entries.length === 0) return <EmptyState>{emptyText}</EmptyState>;
    return (
      <CardGrid
        items={entries}
        getKey={(entry) => entry.item.id}
        renderItem={(entry) => <EventCard entry={entry} language={language} />}
      />
    );
  };

  return (
    <ContentPage title={t('nav.events')}>
      <Tabs
        label={t('events.tabsLabel')}
        selected={selected}
        onSelect={selectTab}
        tabs={[
          {
            id: 'upcoming',
            label: t('events.upcoming'),
            panel: panel(upcoming, t('events.emptyUpcoming')),
          },
          { id: 'past', label: t('events.past'), panel: panel(past, t('events.emptyPast')) },
        ]}
      />
    </ContentPage>
  );
}
