import type { ContentItem, Localized } from '../../../data/types';

export interface ServiceItem extends ContentItem {
  /** Client-defined display order, ascending. */
  order: number;
  summary: Localized<string>;
}

/**
 * Service content. Intentionally empty until the client supplies approved
 * Live & Lauteet copy and images (see README "Open items").
 */
export const services: readonly ServiceItem[] = [];
