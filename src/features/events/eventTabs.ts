import type { Language } from '../../i18n/languages';
import { pathFor } from '../../routes/routeTable';

/**
 * The selected events tab lives in the URL (`?tab=past`) so it survives refresh,
 * can be shared and is restored by the back button. Upcoming is the default and has
 * no parameter.
 */
export type EventTab = 'upcoming' | 'past';

export const EVENT_TAB_PARAM = 'tab';

export function parseEventTab(value: string | null): EventTab {
  return value === 'past' ? 'past' : 'upcoming';
}

export function eventsListPath(language: Language, tab: EventTab = 'upcoming'): string {
  const path = pathFor(language, 'events');
  return tab === 'past' ? `${path}?${EVENT_TAB_PARAM}=past` : path;
}
