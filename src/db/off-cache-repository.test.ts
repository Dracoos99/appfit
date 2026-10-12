import type { OffProduct } from '@/features/scanner/off-normalize';

import {
  getCachedProduct,
  getOffCache,
  listCachedProducts,
  saveOffCache,
} from './off-cache-repository';
import { createTestUserDb, testEnv } from './testing/test-user-db';

const product = (overrides: Partial<OffProduct> = {}): OffProduct => ({
  barcode: '7750182002363',
  name: 'Gaseosa',
  brand: 'Marca',
  basis: '100ml',
  needsPreparation: false,
  values: {
    energyKcal: 42,
    proteinG: 0,
    fatG: null,
    carbsTotalG: 10.6,
    carbsAvailG: null,
    fiberG: null,
    sugarsG: 10.6,
    satFatG: null,
    sodiumMg: 12,
  },
  ...overrides,
});

describe('off_cache', () => {
  it('keeps a found product exactly as the API gave it', () => {
    const db = createTestUserDb();
    saveOffCache(db, testEnv(), '7750182002363', { status: 'found', product: product() });

    expect(getOffCache(db, ['7750182002363'])).toEqual({ status: 'found', product: product() });
    expect(getCachedProduct(db, '7750182002363')).toEqual(product());
  });

  it('keeps a "not found" with the time of the answer', () => {
    const db = createTestUserDb();
    saveOffCache(db, testEnv(), '7750182002363', { status: 'not_found' });

    expect(getOffCache(db, ['7750182002363'])).toEqual({
      status: 'not_found',
      fetchedAt: '2026-10-11T15:00:00.000Z',
    });
    expect(getCachedProduct(db, '7750182002363')).toBeNull();
  });

  it('finds the code under any of its forms', () => {
    const db = createTestUserDb();
    saveOffCache(db, testEnv(), '0036000291452', {
      status: 'found',
      product: product({ barcode: '0036000291452' }),
    });
    expect(getOffCache(db, ['036000291452', '0036000291452'])?.status).toBe('found');
    expect(getOffCache(db, ['0000000000000'])).toBeNull();
    expect(getOffCache(db, [])).toBeNull();
  });

  it('replaces the answer for the same code, keeping one row', () => {
    const db = createTestUserDb();
    const env = testEnv();
    saveOffCache(db, env, '7750182002363', { status: 'not_found' });
    saveOffCache(db, env, '7750182002363', { status: 'found', product: product() });

    expect(getOffCache(db, ['7750182002363'])?.status).toBe('found');
    expect(listCachedProducts(db)).toHaveLength(1);
  });

  it('lists only the products found, for the search by name', () => {
    const db = createTestUserDb();
    const env = testEnv();
    saveOffCache(db, env, '7750182002363', { status: 'found', product: product() });
    saveOffCache(db, env, '7750000000001', { status: 'not_found' });

    expect(listCachedProducts(db).map((p) => p.barcode)).toEqual(['7750182002363']);
  });
});
