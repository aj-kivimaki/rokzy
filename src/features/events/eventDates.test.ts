import { describe, expect, it } from 'vitest';
import { fixtureEvents } from '../../test/fixtures/content';
import {
  classifyEvents,
  formatEventDate,
  formatEventTime,
  isIsoDate,
  isTime,
  todayInFinland,
  visibleEvents,
} from './eventDates';
import type { EventItem } from './data/events';

const ids = (events: EventItem[]) => events.map((e) => e.id);
const ev = (id: string, date: string, time?: string): EventItem => ({
  id,
  date,
  time,
  content: { fi: { slug: id, name: id, summary: id, location: 'x' } },
});

describe('todayInFinland', () => {
  it('returns the Finnish calendar date, not the UTC date', () => {
    // 22:30 UTC on 31 Dec is already 00:30 on 1 Jan in Helsinki (UTC+2).
    expect(todayInFinland(new Date('2026-12-31T22:30:00Z'))).toBe('2027-01-01');
    expect(todayInFinland(new Date('2026-12-31T21:30:00Z'))).toBe('2026-12-31');
  });

  it('handles daylight saving time (UTC+3 in summer)', () => {
    expect(todayInFinland(new Date('2027-06-30T21:30:00Z'))).toBe('2027-07-01');
    expect(todayInFinland(new Date('2027-06-30T20:30:00Z'))).toBe('2027-06-30');
  });
});

describe('classifyEvents', () => {
  const today = '2027-03-10';

  it('puts events dated today in upcoming', () => {
    const { upcoming, past } = classifyEvents([ev('today', today)], today);
    expect(ids(upcoming)).toEqual(['today']);
    expect(past).toEqual([]);
  });

  it('puts events before today in past', () => {
    const { upcoming, past } = classifyEvents([ev('yesterday', '2027-03-09')], today);
    expect(upcoming).toEqual([]);
    expect(ids(past)).toEqual(['yesterday']);
  });

  it('sorts upcoming events nearest first and past events most recent first', () => {
    const { upcoming, past } = classifyEvents(fixtureEvents, today);
    expect(ids(upcoming)).toEqual(['today', 'soon', 'later']);
    expect(ids(past)).toEqual(['yesterday', 'old-fi-only']);
  });

  it('orders events on the same date by start time, untimed first', () => {
    const sameDay = [
      ev('evening', today, '19:00'),
      ev('noon', today, '12:00'),
      ev('all-day', today),
    ];
    expect(ids(classifyEvents(sameDay, today).upcoming)).toEqual(['all-day', 'noon', 'evening']);
    expect(ids(classifyEvents(sameDay, '2027-03-11').past)).toEqual(['evening', 'noon', 'all-day']);
  });

  it('moves an event from upcoming to past automatically when its date has passed', () => {
    const events = [ev('gig', '2027-03-10')];
    expect(ids(classifyEvents(events, '2027-03-10').upcoming)).toEqual(['gig']);
    expect(ids(classifyEvents(events, '2027-03-11').past)).toEqual(['gig']);
  });

  it('excludes drafts and events with invalid dates', () => {
    const events = [...fixtureEvents, ev('bad', '2027-02-30'), ev('worse', '10.3.2027')];
    const { upcoming, past } = classifyEvents(events, today);
    expect([...ids(upcoming), ...ids(past)]).not.toContain('draft');
    expect([...ids(upcoming), ...ids(past)]).not.toContain('bad');
    expect([...ids(upcoming), ...ids(past)]).not.toContain('worse');
  });

  it('does not mutate the input', () => {
    const input = [...fixtureEvents];
    classifyEvents(input, today);
    expect(input).toEqual(fixtureEvents);
  });
});

describe('visibleEvents', () => {
  it('keeps published events and events without an explicit status', () => {
    const events = [
      ev('a', '2027-01-01'),
      { ...ev('b', '2027-01-01'), status: 'published' as const },
    ];
    expect(ids(visibleEvents(events))).toEqual(['a', 'b']);
  });
});

describe('date validation', () => {
  it('accepts only real YYYY-MM-DD dates', () => {
    expect(isIsoDate('2027-02-28')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2027-13-01')).toBe(false);
    expect(isIsoDate('2027-3-1')).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });

  it('accepts only 24-hour HH:MM times', () => {
    expect(isTime('00:00')).toBe(true);
    expect(isTime('23:59')).toBe(true);
    expect(isTime('24:00')).toBe(false);
    expect(isTime('9:00')).toBe(false);
  });
});

describe('formatting', () => {
  it('formats dates per language without shifting the day', () => {
    expect(formatEventDate('2027-03-06', 'fi')).toBe('6. maaliskuuta 2027');
    expect(formatEventDate('2027-03-06', 'en')).toBe('6 March 2027');
    expect(formatEventDate('2027-01-01', 'en')).toBe('1 January 2027');
  });

  it('uses the Finnish time separator in Finnish', () => {
    expect(formatEventTime('19:00', 'fi')).toBe('19.00');
    expect(formatEventTime('19:00', 'en')).toBe('19:00');
  });
});
