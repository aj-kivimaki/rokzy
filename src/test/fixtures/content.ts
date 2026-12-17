import type { EventItem } from '../../features/events/data/events';
import type { ServiceItem } from '../../features/services/data/services';

/** Test-only content. Real content files stay free of invented events and services. */

const alt = (name: string) => ({ fi: `${name} (kuva)`, en: `${name} (image)` });

function event(
  id: string,
  date: string,
  extra: Partial<EventItem> = {},
  languages: ('fi' | 'en')[] = ['fi', 'en'],
): EventItem {
  return {
    id,
    date,
    image: { src: `/images/test/${id}.webp`, alt: alt(id) },
    content: Object.fromEntries(
      languages.map((language) => [
        language,
        {
          slug: `${id}-${language}`,
          name: `${id} ${language.toUpperCase()}`,
          summary: `${id} summary ${language}`,
          location: language === 'fi' ? 'Joutsa' : 'Joutsa, Finland',
        },
      ]),
    ),
    ...extra,
  };
}

/** "Today" for these fixtures is 2027-03-10 in Finland. Deliberately unsorted. */
export const FIXTURE_TODAY = new Date('2027-03-10T10:00:00Z');

export const fixtureEvents: EventItem[] = [
  event('later', '2027-05-01'),
  event('yesterday', '2027-03-09'),
  event('today', '2027-03-10'),
  event('old-fi-only', '2026-08-15', {}, ['fi']),
  event('draft', '2027-04-01', { status: 'draft' }),
  event('soon', '2027-03-20', {
    time: '19:00',
    gallery: [{ src: '/images/test/soon-2.webp', alt: alt('soon gallery') }],
  }),
];

// Rich content for the detail-page test.
const soon = fixtureEvents.find((e) => e.id === 'soon')!;
soon.content.fi = {
  ...soon.content.fi!,
  description: ['Ensimmäinen kappale.', 'Toinen kappale.'],
  links: [{ label: 'Liput', url: 'https://example.com/liput' }],
};
soon.content.en = {
  ...soon.content.en!,
  description: ['First paragraph.', 'Second paragraph.'],
  links: [{ label: 'Tickets', url: 'https://example.com/tickets' }],
};

function service(id: string, order: number): ServiceItem {
  return {
    id,
    order,
    content: {
      fi: { slug: `${id}-fi`, name: `${id} FI`, summary: `${id} kuvaus` },
      en: { slug: `${id}-en`, name: `${id} EN`, summary: `${id} summary` },
    },
  };
}

/** Data order differs from both display order and alphabetical order. */
export const fixtureServices: ServiceItem[] = [
  service('bravo', 3),
  service('charlie', 1),
  service('alpha', 2),
];
