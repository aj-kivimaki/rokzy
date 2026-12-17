import { createDefaultDeps } from '../lib/contact/defaultDeps';
import { consoleLogger } from '../lib/contact/log';
import { handleSubmissionEvent } from '../lib/contact/processSubmission';

/**
 * Netlify event function, triggered by its file name for every *verified* Netlify
 * Forms submission (spam-flagged and honeypot submissions do not trigger it). It is
 * not a public endpoint: Netlify signs and verifies event invocations.
 *
 * Sends the company notification and the visitor confirmation via Brevo, with
 * durable per-email deduplication keyed by the Netlify submission id. Netlify does not
 * document retries for event functions, so failed sends are retried by the scheduled
 * `retry-contact-emails` function instead. See ./README.md.
 */
export default async (req: Request): Promise<Response> => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    consoleLogger.error('submission.malformed_event');
    return new Response(null, { status: 200 });
  }
  try {
    const { status } = await handleSubmissionEvent(body, createDefaultDeps());
    return new Response(null, { status });
  } catch (error) {
    // E.g. Netlify Blobs unavailable. The submission remains in Netlify Forms.
    consoleLogger.error('submission.processing_error', {
      code: error instanceof Error ? error.name : 'unknown',
    });
    return new Response(null, { status: 500 });
  }
};
