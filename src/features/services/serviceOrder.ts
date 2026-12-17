import type { ServiceItem } from './data/services';

/** Services in their client-defined display order (`order` ascending; ties keep data order). */
export function sortServices(services: readonly ServiceItem[]): ServiceItem[] {
  return [...services].sort((a, b) => a.order - b.order);
}
