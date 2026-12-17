import { createBrevoProvider } from './brevoProvider';
import { loadEmailConfig } from './config';
import { createBlobDeliveryStore } from './deliveryStore';
import { consoleLogger } from './log';
import type { DeliveryDeps } from './processSubmission';

/** Production wiring: Netlify Blobs, Brevo and console logging. */
export function createDefaultDeps(): DeliveryDeps {
  return {
    store: createBlobDeliveryStore(),
    email: () => {
      const config = loadEmailConfig(process.env);
      return { config, provider: createBrevoProvider(config.brevoApiKey) };
    },
    logger: consoleLogger,
  };
}
