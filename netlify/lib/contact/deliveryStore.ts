import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import type { ContactSubmission } from '../../../src/features/contact/contactSchema';
import type { EmailKind } from './log';

/**
 * Durable per-submission delivery state in Netlify Blobs (site-wide store, so it
 * survives deploys).
 *
 * - `delivery/<submissionId>/<kind>`: one record per email (notification, confirmation),
 *   so each is tracked and retried independently. No personal data. Deleted by the
 *   daily retention clean-up (`cleanup.ts`) once its pending copy is gone and it has
 *   not changed for 30 days.
 * - `pending/<submissionId>`: the validated submission, kept only until both emails are
 *   accepted by Brevo or given up on, so the scheduled retry can resend. Contains
 *   personal data; deleted as soon as it is no longer needed (see README).
 */
export type DeliveryState = 'sending' | 'sent' | 'failed' | 'abandoned';

export interface DeliveryRecord {
  state: DeliveryState;
  /** Send attempts started, including the current one. */
  attempts: number;
  updatedAt: string;
  /** While `sending`: when another invocation may take over. */
  leaseUntil?: string;
  /**
   * While `sending`: random id of the claim. It makes every claim record's content, and
   * so its ETag, unique: an invocation's ETag can then only match the record it wrote
   * itself, never a later record that happens to look the same. How production Blobs
   * computes ETags is not documented (the local test server uses an MD5 of the content,
   * so identical content gets identical ETags there); the claim id makes ownership
   * independent of that.
   */
  claimId?: string;
  /** Provider message id once accepted. */
  messageId?: string;
  /** Last failure code (`EmailSendError` code, optionally `:providerCode`). */
  lastError?: string;
}

export interface PendingRecord {
  receivedAt: string;
  submission: ContactSubmission;
}

export interface Versioned<T> {
  value: T;
  etag: string;
}

/**
 * Result of a conditional write. `etag` is the new record's ETag, for a later
 * conditional write by the same writer; empty if the server did not return one.
 */
export type WriteResult = { modified: true; etag: string } | { modified: false };

export interface DeliveryStore {
  getDelivery(id: string, kind: EmailKind): Promise<Versioned<DeliveryRecord> | null>;
  /** Writes only if no record exists. Not modified if another writer got there first. */
  createDelivery(id: string, kind: EmailKind, record: DeliveryRecord): Promise<WriteResult>;
  /**
   * Writes only if the record is unchanged since `etag` was read or written. Not
   * modified if it has changed, no longer exists, or `etag` is empty.
   */
  updateDelivery(
    id: string,
    kind: EmailKind,
    record: DeliveryRecord,
    etag: string,
  ): Promise<WriteResult>;
  putDelivery(id: string, kind: EmailKind, record: DeliveryRecord): Promise<void>;
  getPending(id: string): Promise<PendingRecord | null>;
  savePendingIfNew(id: string, record: PendingRecord): Promise<void>;
  deletePending(id: string): Promise<void>;
  listPendingIds(): Promise<string[]>;
  /**
   * Every stored delivery record's id and kind, for the retention clean-up
   * (`cleanup.ts`). Keys that do not have the `delivery/<id>/<kind>` shape are left out.
   */
  listDeliveryKeys(): Promise<{ id: string; kind: EmailKind }[]>;
  /** Unconditional delete. Only the retention clean-up uses it. */
  deleteDelivery(id: string, kind: EmailKind): Promise<void>;
}

export const STORE_NAME = 'contact-email-delivery';
/**
 * Site-wide stores default to us-east-2 regardless of the functions region; keep this
 * data in the EU. Changing the region later does not migrate existing records.
 */
export const STORE_REGION = 'eu-central-1';

const deliveryKey = (id: string, kind: EmailKind) => `delivery/${id}/${kind}`;
const pendingKey = (id: string) => `pending/${id}`;

const DELIVERY_KEY = /^delivery\/([^/]+)\/(notification|confirmation)$/;
function parseDeliveryKey(key: string): { id: string; kind: EmailKind } | null {
  const match = DELIVERY_KEY.exec(key);
  return match ? { id: match[1]!, kind: match[2] as EmailKind } : null;
}
const parsedDeliveryKeys = (keys: Iterable<string>) =>
  [...keys].flatMap((key) => parseDeliveryKey(key) ?? []);

const NOT_MODIFIED: WriteResult = { modified: false };

const toWriteResult = ({ modified, etag }: { modified: boolean; etag?: string }): WriteResult =>
  modified ? { modified: true, etag: etag ?? '' } : NOT_MODIFIED;

/** `@netlify/blobs` throws (status 404) for a conditional update of a missing key. */
const isNotFound = (error: unknown) =>
  error instanceof Error && 'status' in error && error.status === 404;

/**
 * Explicit connection settings, for tests against a local `BlobsServer`. In Netlify
 * Functions the connection comes from the environment and this is left out.
 */
export interface BlobConnection {
  siteID: string;
  token: string;
  edgeURL: string;
  uncachedEdgeURL: string;
}

export function createBlobDeliveryStore(connection?: BlobConnection): DeliveryStore {
  // Created lazily, so events rejected before delivery (spam, invalid data) never
  // touch storage. Strong consistency: a duplicate invocation must see a claim
  // written moments earlier.
  let instance: ReturnType<typeof getStore> | undefined;
  const blobs = () =>
    (instance ??= getStore({
      name: STORE_NAME,
      consistency: 'strong',
      region: STORE_REGION,
      ...connection,
    }));

  return {
    async getDelivery(id, kind) {
      const entry = await blobs().getWithMetadata(deliveryKey(id, kind), { type: 'json' });
      if (!entry) return null;
      return { value: entry.data as DeliveryRecord, etag: entry.etag ?? '' };
    },
    async createDelivery(id, kind, record) {
      return toWriteResult(
        await blobs().setJSON(deliveryKey(id, kind), record, { onlyIfNew: true }),
      );
    },
    async updateDelivery(id, kind, record, etag) {
      // `onlyIfMatch: ''` would be ignored by the client, making the write unconditional.
      if (!etag) return NOT_MODIFIED;
      try {
        return toWriteResult(
          await blobs().setJSON(deliveryKey(id, kind), record, { onlyIfMatch: etag }),
        );
      } catch (error) {
        if (isNotFound(error)) return NOT_MODIFIED;
        throw error;
      }
    },
    async putDelivery(id, kind, record) {
      await blobs().setJSON(deliveryKey(id, kind), record);
    },
    async getPending(id) {
      return (await blobs().get(pendingKey(id), { type: 'json' })) as PendingRecord | null;
    },
    async savePendingIfNew(id, record) {
      await blobs().setJSON(pendingKey(id), record, { onlyIfNew: true });
    },
    async deletePending(id) {
      await blobs().delete(pendingKey(id));
    },
    async listPendingIds() {
      const { blobs: entries } = await blobs().list({ prefix: 'pending/' });
      return entries.map((entry) => entry.key.slice('pending/'.length));
    },
    async listDeliveryKeys() {
      const { blobs: entries } = await blobs().list({ prefix: 'delivery/' });
      return parsedDeliveryKeys(entries.map((entry) => entry.key));
    },
    async deleteDelivery(id, kind) {
      await blobs().delete(deliveryKey(id, kind));
    },
  };
}

/**
 * In-memory implementation with the same conditional-write semantics, for tests.
 * ETags are computed like the local Netlify Blobs test server computes them (quoted MD5
 * of the stored JSON), so identical content yields an identical ETag. This is the
 * strictest case for claim ownership; production ETag generation is not documented.
 */
export function createMemoryDeliveryStore(): DeliveryStore & {
  deliveries: Map<string, Versioned<DeliveryRecord>>;
  pending: Map<string, PendingRecord>;
} {
  const deliveries = new Map<string, Versioned<DeliveryRecord>>();
  const pending = new Map<string, PendingRecord>();
  const etagOf = (record: DeliveryRecord) =>
    `"${createHash('md5').update(JSON.stringify(record)).digest('hex')}"`;
  const clone = <T>(value: T): T => structuredClone(value);
  const write = (key: string, record: DeliveryRecord): WriteResult => {
    const etag = etagOf(record);
    deliveries.set(key, { value: clone(record), etag });
    return { modified: true, etag };
  };

  return {
    deliveries,
    pending,
    async getDelivery(id, kind) {
      const entry = deliveries.get(deliveryKey(id, kind));
      return entry ? clone(entry) : null;
    },
    async createDelivery(id, kind, record) {
      const key = deliveryKey(id, kind);
      if (deliveries.has(key)) return NOT_MODIFIED;
      return write(key, record);
    },
    async updateDelivery(id, kind, record, etag) {
      const key = deliveryKey(id, kind);
      if (!etag || deliveries.get(key)?.etag !== etag) return NOT_MODIFIED;
      return write(key, record);
    },
    async putDelivery(id, kind, record) {
      write(deliveryKey(id, kind), record);
    },
    async getPending(id) {
      const entry = pending.get(id);
      return entry ? clone(entry) : null;
    },
    async savePendingIfNew(id, record) {
      if (!pending.has(id)) pending.set(id, clone(record));
    },
    async deletePending(id) {
      pending.delete(id);
    },
    async listPendingIds() {
      return [...pending.keys()];
    },
    async listDeliveryKeys() {
      return parsedDeliveryKeys(deliveries.keys());
    },
    async deleteDelivery(id, kind) {
      deliveries.delete(deliveryKey(id, kind));
    },
  };
}
