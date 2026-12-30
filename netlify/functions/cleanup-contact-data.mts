import type { Config } from '@netlify/functions';
import { cleanupDeliveryRecords } from '../lib/contact/cleanup';
import { createDefaultDeps } from '../lib/contact/defaultDeps';
import { consoleLogger } from '../lib/contact/log';

/**
 * Daily retention clean-up: deletes contact-email delivery records from Netlify Blobs
 * once they are no longer needed (no pending copy, unchanged for 30 days). Separate
 * from the submission and retry functions, so a failure here never affects sending.
 * Never sends email and never touches pending copies. See ./README.md.
 */
export default async (): Promise<void> => {
  try {
    await cleanupDeliveryRecords(createDefaultDeps());
  } catch (error) {
    consoleLogger.error('cleanup.processing_error', {
      code: error instanceof Error ? error.name : 'unknown',
    });
  }
};

export const config: Config = {
  schedule: '@daily',
};
