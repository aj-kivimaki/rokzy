// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import cleanupContactData, { config } from './functions/cleanup-contact-data.mts';
import { createMemoryDeliveryStore, type DeliveryStore } from './lib/contact/deliveryStore';
import { SUBMISSION } from './lib/contact/testSupport';

/**
 * The scheduled clean-up function, with the production store swapped for the in-memory
 * one. (Kept outside netlify/functions/, where every file is deployed as a function.)
 * The clean-up rules themselves are tested in lib/contact/cleanup.test.ts.
 */
const deps = vi.hoisted(() => ({ store: undefined as unknown }));
vi.mock('./lib/contact/defaultDeps', () => ({
  createDefaultDeps: () => ({
    store: deps.store,
    logger: { info: () => {}, warn: () => {}, error: () => {} },
    email: () => {
      throw new Error('the clean-up must not load the email configuration');
    },
  }),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('cleanup-contact-data scheduled function', () => {
  it('runs daily', () => {
    expect(config).toEqual({ schedule: '@daily' });
  });

  it('deletes delivery records past retention, keeps pending ones', async () => {
    const store = createMemoryDeliveryStore();
    const old = { state: 'sent' as const, attempts: 1, updatedAt: '2020-01-01T00:00:00.000Z' };
    await store.putDelivery('done', 'notification', old);
    await store.putDelivery('pending', 'notification', old);
    await store.savePendingIfNew('pending', {
      receivedAt: '2020-01-01T00:00:00.000Z',
      submission: SUBMISSION,
    });
    deps.store = store;

    await expect(cleanupContactData()).resolves.toBeUndefined();
    expect([...store.deliveries.keys()]).toEqual(['delivery/pending/notification']);
    expect([...store.pending.keys()]).toEqual(['pending']);
  });

  it('logs and resolves when the store fails, so the failure stays inside this function', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing: Partial<DeliveryStore> = {
      listDeliveryKeys: () =>
        Promise.reject(Object.assign(new Error('down'), { name: 'BlobsError' })),
    };
    deps.store = failing;

    await expect(cleanupContactData()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      JSON.stringify({ event: 'cleanup.processing_error', code: 'BlobsError' }),
    );
  });
});
