import { describe, expect, it } from 'vitest';
import { events } from '../features/events/data/events';
import type { EventItem } from '../features/events/data/events';
import { services } from '../features/services/data/services';
import type { ServiceItem } from '../features/services/data/services';
import { fixtureEvents, fixtureServices } from '../test/fixtures/content';
import { validateEvents, validateServices } from './validateContent';

describe('real content data', () => {
  it('events are valid', () => {
    expect(validateEvents(events)).toEqual([]);
  });

  it('services are valid', () => {
    expect(validateServices(services)).toEqual([]);
  });
});

describe('validateEvents', () => {
  it('accepts the fixtures', () => {
    expect(validateEvents(fixtureEvents)).toEqual([]);
  });

  it('reports invalid dates, times, slugs and missing translations of alt text', () => {
    const broken: EventItem = {
      id: 'broken',
      date: '2027-02-30',
      time: '7pm',
      image: { src: '/x.webp', alt: { fi: 'Kuva' } },
      content: {
        fi: { slug: 'Bad Slug', name: 'Nimi', summary: 'Kuvaus', location: ' ' },
        en: { slug: 'ok', name: 'Name', summary: 'Summary', location: 'Joutsa' },
      },
    };
    expect(validateEvents([broken])).toEqual([
      'Event "broken": invalid fi slug "Bad Slug"',
      'Event "broken": main image is missing en alt text',
      'Event "broken": invalid date "2027-02-30"',
      'Event "broken": invalid time "7pm"',
      'Event "broken": empty fi location',
    ]);
  });

  it('reports duplicate ids, duplicate slugs and items without any content', () => {
    const [a] = fixtureEvents as [EventItem];
    const errors = validateEvents([a, { ...a }, { ...a, id: 'empty', content: {} }]);
    expect(errors).toContain(`Event "${a.id}": duplicate id`);
    expect(errors).toContain('Event "empty": no content in any language');
    expect(errors).toContain(`Event: duplicate fi slug "${a.content.fi!.slug}"`);
  });
});

describe('validateServices', () => {
  it('accepts the fixtures', () => {
    expect(validateServices(fixtureServices)).toEqual([]);
  });

  it('reports duplicate orders and missing CTA labels', () => {
    const [a, b] = fixtureServices as [ServiceItem, ServiceItem];
    const errors = validateServices([
      { ...a, cta: { label: { fi: 'Varaa' }, contactSubject: 'general' } },
      { ...b, order: a.order },
    ]);
    expect(errors).toEqual([
      `Service "${a.id}": CTA is missing a en label`,
      `Service "${b.id}": duplicate order ${a.order}`,
    ]);
  });

  it('requires placeholder status when copy contains a placeholder marker', () => {
    const [a] = fixtureServices as [ServiceItem];
    const withMarker = (status?: 'ready' | 'placeholder'): ServiceItem => ({
      ...a,
      content: {
        fi: {
          ...a.content.fi!,
          description: ['[PAIKKAMERKKI] Teksti tulossa.'],
          contentStatus: status,
        },
        en: { ...a.content.en!, summary: '[PLACEHOLDER] Pending.', contentStatus: status },
      },
    });
    const message = (language: string) =>
      `Service "${a.id}": ${language} copy contains a placeholder marker but is not marked contentStatus 'placeholder'`;
    expect(validateServices([withMarker()])).toEqual([message('fi'), message('en')]);
    expect(validateServices([withMarker('ready')])).toEqual([message('fi'), message('en')]);
    expect(validateServices([withMarker('placeholder')])).toEqual([]);
  });
});
