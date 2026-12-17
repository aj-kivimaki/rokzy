import type { Language } from '../../i18n/languages';
import type { EventItem } from './data/events';

/**
 * Event dates are plain calendar dates (`YYYY-MM-DD`) in Finnish time. They are never
 * parsed into `Date` objects for classification: "today" is computed as a calendar
 * date in Europe/Helsinki and compared as a string (ISO dates sort lexicographically).
 * This makes classification independent of the visitor's own timezone.
 */
export const EVENT_TIME_ZONE = 'Europe/Helsinki';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** True for a real calendar date in `YYYY-MM-DD` form (rejects e.g. 2027-02-30). */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function isTime(value: string): boolean {
  return TIME.test(value);
}

/** Today's calendar date in Finland, `YYYY-MM-DD`. */
export function todayInFinland(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD; build from parts to be robust to locale data changes.
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: EVENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Events that may be shown: published and with a valid date. */
export function visibleEvents(events: readonly EventItem[]): EventItem[] {
  return events.filter((event) => event.status !== 'draft' && isIsoDate(event.date));
}

/** Chronological order: date, then start time (events without a time first), then id. */
function compareChronologically(a: EventItem, b: EventItem): number {
  return (
    a.date.localeCompare(b.date) ||
    (a.time ?? '').localeCompare(b.time ?? '') ||
    a.id.localeCompare(b.id)
  );
}

export interface ClassifiedEvents {
  /** Today or later, nearest first. */
  upcoming: EventItem[];
  /** Before today, most recent first. */
  past: EventItem[];
}

/** Splits visible events into upcoming and past relative to `today` (`YYYY-MM-DD`). */
export function classifyEvents(events: readonly EventItem[], today: string): ClassifiedEvents {
  const sorted = visibleEvents(events).sort(compareChronologically);
  return {
    upcoming: sorted.filter((event) => event.date >= today),
    past: sorted.filter((event) => event.date < today).reverse(),
  };
}

export function isPastEvent(event: EventItem, today: string): boolean {
  return event.date < today;
}

const DATE_LOCALES: Record<Language, string> = { fi: 'fi-FI', en: 'en-GB' };

/** Human-readable date, e.g. "6. maaliskuuta 2027" / "6 March 2027". */
export function formatEventDate(date: string, language: Language): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  // A UTC midnight formatted in UTC always shows the same calendar date.
  return new Intl.DateTimeFormat(DATE_LOCALES[language], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Finnish uses a period as the time separator ("19.00"); English keeps "19:00". */
export function formatEventTime(time: string, language: Language): string {
  return language === 'fi' ? time.replace(':', '.') : time;
}
