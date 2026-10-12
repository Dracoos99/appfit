import { createCustomFood } from '@/db/diary-repository';
import { getOffCache } from '@/db/off-cache-repository';
import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';
import { createTestUserDb, testEnv } from '@/db/testing/test-user-db';

import { lookupBarcode } from './lookup';
import { createLookupSources } from './lookup-sources';
import type { OffFetchResult } from './off-api';

const EMPTY = {
  energyKcal: null,
  proteinG: null,
  fatG: null,
  carbsTotalG: null,
  carbsAvailG: null,
  fiberG: null,
  sugarsG: null,
  satFatG: null,
  sodiumMg: null,
};

function setup(answer: OffFetchResult = { status: 'offline' }) {
  const asked: string[] = [];
  const dbs = {
    catalog: asyncSqlite(copyOfBundledDb('catalog.db')),
    off: asyncSqlite(copyOfBundledDb('off.db')),
    user: createTestUserDb(),
  };
  const env = testEnv();
  const api = {
    fetchProduct: async (code: string) => {
      asked.push(code);
      return answer;
    },
  };
  return { dbs, env, asked, sources: createLookupSources(dbs, env, api) };
}

describe('createLookupSources', () => {
  it('finds an own product by its code, before anything else', async () => {
    const { dbs, env, sources, asked } = setup();
    const id = createCustomFood(dbs.user, env, {
      name: 'Mi producto',
      brand: null,
      barcode: '0041789002984',
      basis: '100g',
      servingAmount: null,
      linkedOrigin: null,
      linkedFoodKey: null,
      ...EMPTY,
    });

    // The same code is in off.db, but the own product comes first.
    expect(await lookupBarcode('041789002984', 'upc_a', sources)).toMatchObject({
      status: 'found',
      source: 'custom',
      food: { origin: 'custom', foodKey: id },
    });
    expect(asked).toEqual([]);
  });

  it('finds an off.db product without a connection', async () => {
    const { sources, asked } = setup({ status: 'offline' });
    expect(await lookupBarcode('041789002984', 'upc_a', sources)).toMatchObject({
      status: 'found',
      source: 'off_db',
      food: { origin: 'off', foodKey: '0041789002984' },
    });
    expect(asked).toEqual([]);
  });

  it('asks the API for an unknown code and keeps the answer in off_cache', async () => {
    const { dbs, sources, asked } = setup({
      status: 'found',
      product: {
        barcode: '7750000000017',
        name: 'Galleta nueva',
        brand: null,
        basis: '100g',
        needsPreparation: false,
        values: { ...EMPTY, energyKcal: 480 },
      },
    });

    expect(await lookupBarcode('7750000000017', 'ean13', sources)).toMatchObject({
      status: 'found',
      source: 'api',
    });
    expect(asked).toEqual(['7750000000017']);
    expect(getOffCache(dbs.user, ['7750000000017'])?.status).toBe('found');

    // The second time it comes from the cache.
    expect(await lookupBarcode('7750000000017', 'ean13', sources)).toMatchObject({
      source: 'off_cache',
    });
    expect(asked).toHaveLength(1);
  });

  it('says it is offline for an unknown code, without blocking', async () => {
    const { sources } = setup({ status: 'offline' });
    expect(await lookupBarcode('7750000000017', 'ean13', sources)).toEqual({
      status: 'offline',
      barcode: '7750000000017',
    });
  });
});
