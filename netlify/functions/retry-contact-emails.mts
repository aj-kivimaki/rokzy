import type { Config } from '@netlify/functions';
import { createDefaultDeps } from '../lib/contact/defaultDeps';
import { consoleLogger } from '../lib/contact/log';
import { retryPendingSubmissions } from '../lib/contact/processSubmission';

/**
 * Scheduled retry for contact emails that were not accepted by Brevo on the first
 * attempt (provider outage, invalid configuration fixed later, timeouts). Only emails
 * not yet accepted are resent. See ./README.md.
 */
export default async (): Promise<void> => {
  try {
    await retryPendingSubmissions(createDefaultDeps());
  } catch (error) {
    consoleLogger.error('retry.processing_error', {
      code: error instanceof Error ? error.name : 'unknown',
    });
  }
};

export const config: Config = {
  schedule: '@hourly',
};
