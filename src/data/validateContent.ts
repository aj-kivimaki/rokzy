import { isIsoDate, isTime } from '../features/events/eventDates';
import type { EventItem } from '../features/events/data/events';
import type { ServiceItem } from '../features/services/data/services';
import { SUPPORTED_LANGUAGES } from '../i18n/languages';
import type { ContentImage, ContentItem, LocalizedContent } from './types';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Safety net only: placeholder markers in visible copy must come with
 * `contentStatus: 'placeholder'`, so a forgotten status cannot publish a placeholder
 * page to search engines. Indexing itself is driven by `contentStatus`, never by text.
 */
const PLACEHOLDER_MARKER = /\[(?:PLACEHOLDER|PAIKKAMERKKI)\]/;

/**
 * Checks content data for mistakes the type system cannot catch. Returns a list of
 * human-readable problems (empty when valid). Run against the real data by the unit
 * tests, so invalid content fails CI rather than rendering incorrectly.
 */
function validateItems(items: readonly ContentItem<LocalizedContent>[], kind: string): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();

  for (const item of items) {
    const where = `${kind} "${item.id}"`;
    if (!item.id.trim()) errors.push(`${kind} has an empty id`);
    if (ids.has(item.id)) errors.push(`${where}: duplicate id`);
    ids.add(item.id);

    const languages = SUPPORTED_LANGUAGES.filter((language) => item.content[language]);
    if (languages.length === 0) errors.push(`${where}: no content in any language`);

    for (const language of languages) {
      const text = item.content[language]!;
      if (!SLUG.test(text.slug)) errors.push(`${where}: invalid ${language} slug "${text.slug}"`);
      if (!text.name.trim()) errors.push(`${where}: empty ${language} name`);
      if (!text.summary.trim()) errors.push(`${where}: empty ${language} summary`);
      const copy = [text.name, text.tagline ?? '', text.summary, ...(text.description ?? [])];
      if (
        copy.some((value) => PLACEHOLDER_MARKER.test(value)) &&
        text.contentStatus !== 'placeholder'
      ) {
        errors.push(
          `${where}: ${language} copy contains a placeholder marker but is not marked contentStatus 'placeholder'`,
        );
      }

      const images: (ContentImage | undefined)[] = [item.image, ...(item.gallery ?? [])];
      images.forEach((image, index) => {
        if (image && !image.alt[language]?.trim()) {
          const label = index === 0 ? 'main image' : `gallery image ${index}`;
          errors.push(`${where}: ${label} is missing ${language} alt text`);
        }
      });
    }
  }

  for (const language of SUPPORTED_LANGUAGES) {
    const slugs = items.flatMap((item) => item.content[language]?.slug ?? []);
    for (const slug of new Set(slugs.filter((slug, i) => slugs.indexOf(slug) !== i))) {
      errors.push(`${kind}: duplicate ${language} slug "${slug}"`);
    }
  }

  return errors;
}

export function validateEvents(events: readonly EventItem[]): string[] {
  const errors = validateItems(events, 'Event');
  for (const event of events) {
    const where = `Event "${event.id}"`;
    if (!isIsoDate(event.date)) errors.push(`${where}: invalid date "${event.date}"`);
    if (event.time !== undefined && !isTime(event.time)) {
      errors.push(`${where}: invalid time "${event.time}"`);
    }
    for (const language of SUPPORTED_LANGUAGES) {
      const text = event.content[language];
      if (text && !text.location.trim()) errors.push(`${where}: empty ${language} location`);
    }
  }
  return errors;
}

export function validateServices(services: readonly ServiceItem[]): string[] {
  const errors = validateItems(services, 'Service');
  const orders = new Set<number>();
  for (const service of services) {
    const where = `Service "${service.id}"`;
    if (!Number.isFinite(service.order)) errors.push(`${where}: invalid order`);
    if (orders.has(service.order)) errors.push(`${where}: duplicate order ${service.order}`);
    orders.add(service.order);
    for (const language of SUPPORTED_LANGUAGES) {
      if (service.cta && service.content[language] && !service.cta.label[language]?.trim()) {
        errors.push(`${where}: CTA is missing a ${language} label`);
      }
    }
  }
  return errors;
}
