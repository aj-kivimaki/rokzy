// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createMemoryDeliveryStore,
  type DeliveryRecord,
  type DeliveryStore,
} from './deliveryStore';
import { startLocalBlobs, SUBMISSION } from './testSupport';

/**
 * Contract for the conditional writes the delivery logic relies on. Runs against the
 * production Netlify Blobs adapter (on a local BlobsServer) and the in-memory twin, so
 * the twin used by the other tests is known to behave like the real store.
 */

const record = (state: DeliveryRecord['state'], attempts = 1): DeliveryRecord => ({
  state,
  attempts,
  updatedAt: '2027-01-10T10:00:00.000Z',
});

let blobs: Awaited<ReturnType<typeof startLocalBlobs>>;
beforeAll(async () => {
  blobs = await startLocalBlobs();
});
afterAll(async () => {
  await blobs?.stop();
});

describe.each([
  ['Netlify Blobs (local server)', () => blobs.createStore()],
  ['in-memory', () => createMemoryDeliveryStore() as DeliveryStore],
])('%s delivery store', (_name, createStore) => {
  it('createDelivery writes only if no record exists', async () => {
    const store = createStore();
    const first = await store.createDelivery('s', 'notification', record('sending'));
    expect(first).toEqual({ modified: true, etag: expect.stringMatching(/^".+"$/) });

    const second = await store.createDelivery('s', 'notification', record('failed'));
    expect(second).toEqual({ modified: false });
    expect((await store.getDelivery('s', 'notification'))?.value.state).toBe('sending');
  });

  it('returns the ETag of a write, which a later read reports too', async () => {
    const store = createStore();
    const created = await store.createDelivery('s', 'notification', record('sending'));
    const read = await store.getDelivery('s', 'notification');
    expect(created.modified && created.etag).toBe(read?.etag);
  });

  it('updateDelivery writes only with the current ETag', async () => {
    const store = createStore();
    await store.createDelivery('s', 'notification', record('sending'));
    const { etag } = (await store.getDelivery('s', 'notification'))!;

    const updated = await store.updateDelivery('s', 'notification', record('sent'), etag);
    expect(updated).toEqual({ modified: true, etag: expect.any(String) });
    expect(updated.modified && updated.etag).not.toBe(etag);

    // A second writer holding the old ETag loses.
    const stale = await store.updateDelivery('s', 'notification', record('failed'), etag);
    expect(stale).toEqual({ modified: false });
    expect((await store.getDelivery('s', 'notification'))?.value.state).toBe('sent');
  });

  it('never treats an empty ETag as "no condition"', async () => {
    // The Blobs client ignores `onlyIfMatch: ''` and would write unconditionally.
    const store = createStore();
    await store.createDelivery('s', 'notification', record('sent'));
    const result = await store.updateDelivery('s', 'notification', record('failed'), '');
    expect(result).toEqual({ modified: false });
    expect((await store.getDelivery('s', 'notification'))?.value.state).toBe('sent');
  });

  it('reports a conditional update of a missing record as not modified', async () => {
    const store = createStore();
    const result = await store.updateDelivery('s', 'notification', record('sent'), '"abc"');
    expect(result).toEqual({ modified: false });
    expect(await store.getDelivery('s', 'notification')).toBeNull();
  });

  it('derives ETags from content, so identical records get identical ETags', async () => {
    // This is why claim records carry a random `claimId`: without it, an old claim's
    // ETag could match a later record with the same content.
    const store = createStore();
    const a = await store.createDelivery('a', 'notification', record('sending'));
    const b = await store.createDelivery('b', 'notification', record('sending'));
    expect(a.modified && a.etag).toBe(b.modified && b.etag);

    const c = await store.createDelivery('c', 'notification', {
      ...record('sending'),
      claimId: 'one',
    });
    const d = await store.createDelivery('d', 'notification', {
      ...record('sending'),
      claimId: 'two',
    });
    expect(c.modified && c.etag).not.toBe(d.modified && d.etag);
  });

  it('keeps the two emails of a submission in separate records', async () => {
    const store = createStore();
    await store.createDelivery('s', 'notification', record('sent'));
    expect(await store.getDelivery('s', 'confirmation')).toBeNull();
  });

  it('putDelivery overwrites unconditionally', async () => {
    const store = createStore();
    await store.createDelivery('s', 'notification', record('sending'));
    await store.putDelivery('s', 'notification', record('sent', 2));
    expect((await store.getDelivery('s', 'notification'))?.value).toEqual(record('sent', 2));
  });

  it('stores, lists and deletes pending submissions without overwriting', async () => {
    const store = createStore();
    const pending = { receivedAt: '2027-01-10T10:00:00.000Z', submission: SUBMISSION };
    await store.savePendingIfNew('s', pending);
    await store.savePendingIfNew('s', { ...pending, receivedAt: '2027-02-01T00:00:00.000Z' });
    expect(await store.getPending('s')).toEqual(pending);
    expect(await store.listPendingIds()).toEqual(['s']);

    await store.deletePending('s');
    expect(await store.getPending('s')).toBeNull();
    expect(await store.listPendingIds()).toEqual([]);
  });

  it('lists and deletes delivery records, leaving pending copies alone', async () => {
    const store = createStore();
    await store.createDelivery('a', 'notification', record('sent'));
    await store.createDelivery('a', 'confirmation', record('sent'));
    await store.createDelivery('b', 'notification', record('failed'));
    await store.savePendingIfNew('b', {
      receivedAt: '2027-01-10T10:00:00.000Z',
      submission: SUBMISSION,
    });
    const sorted = async () =>
      (await store.listDeliveryKeys()).sort((x, y) =>
        `${x.id}/${x.kind}`.localeCompare(`${y.id}/${y.kind}`),
      );
    expect(await sorted()).toEqual([
      { id: 'a', kind: 'confirmation' },
      { id: 'a', kind: 'notification' },
      { id: 'b', kind: 'notification' },
    ]);

    await store.deleteDelivery('a', 'notification');
    expect(await store.getDelivery('a', 'notification')).toBeNull();
    expect(await store.getDelivery('a', 'confirmation')).not.toBeNull();
    expect(await store.listPendingIds()).toEqual(['b']);
    // Deleting a missing record is not an error.
    await store.deleteDelivery('a', 'notification');
    expect(await sorted()).toEqual([
      { id: 'a', kind: 'confirmation' },
      { id: 'b', kind: 'notification' },
    ]);
  });
});
