import type { FoodDetail } from '@/features/foods/food-detail';
import { offProductDetail } from '@/features/foods/food-detail';

import { lookupBarcode, type CacheEntry, type LookupSources } from './lookup';
import type { OffFetchResult } from './off-api';
import type { OffProduct } from './off-normalize';

const NOW = new Date(Date.UTC(2026, 9, 12, 15, 0, 0));
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

const product = (barcode: string, name = 'Producto'): OffProduct => ({
  barcode,
  name,
  brand: null,
  basis: '100g',
  needsPreparation: false,
  values: {
    energyKcal: 100,
    proteinG: null,
    fatG: null,
    carbsTotalG: null,
    carbsAvailG: null,
    fiberG: null,
    sugarsG: null,
    satFatG: null,
    sodiumMg: null,
  },
});

const detail = (name: string): FoodDetail => ({ ...offProductDetail(product('1', name)) });

/** Sources that find nothing; each test fills in the ones it needs. */
function sources(overrides: Partial<LookupSources> = {}) {
  const calls: string[] = [];
  const saved: { code: string; entry: unknown }[] = [];
  const track =
    <T>(name: string, value: T) =>
    async (codes: string[]) => {
      calls.push(`${name}:${codes.join(',')}`);
      return value;
    };
  const all: LookupSources = {
    custom: track('custom', null),
    catalog: track('catalog', null),
    offDb: track('offDb', null),
    cache: track<CacheEntry | null>('cache', null),
    api: {
      fetchProduct: async (code): Promise<OffFetchResult> => {
        calls.push(`api:${code}`);
        return { status: 'not_found' };
      },
    },
    saveCache: async (code, entry) => {
      saved.push({ code, entry });
    },
    now: () => NOW,
    ...overrides,
  };
  return { all, calls, saved };
}

describe('lookupBarcode', () => {
  it('looks in own products, catalog, off.db, cache and the API, in that order', async () => {
    const { all, calls } = sources();
    await lookupBarcode('7750182002363', 'ean13', all);
    expect(calls.map((c) => c.split(':')[0])).toEqual([
      'custom',
      'catalog',
      'offDb',
      'cache',
      'api',
    ]);
  });

  it('stops at the first source that has the code', async () => {
    const own = detail('Mi pan');
    const { all, calls } = sources({ custom: async () => own });
    expect(await lookupBarcode('7750182002363', 'ean13', all)).toEqual({
      status: 'found',
      food: own,
      source: 'custom',
    });
    expect(calls).toEqual([]);

    const fromOffDb = detail('Galleta');
    const second = sources({ offDb: async () => fromOffDb });
    expect(await lookupBarcode('7750182002363', 'ean13', second.all)).toMatchObject({
      source: 'off_db',
      food: fromOffDb,
    });
    expect(second.calls.map((c) => c.split(':')[0])).toEqual(['custom', 'catalog']);
  });

  it('passes every form of the code to the local sources', async () => {
    const { all, calls } = sources();
    await lookupBarcode('036000291452', 'upc_a', all);
    expect(calls[0]).toBe('custom:036000291452,0036000291452');
  });

  it('asks the API for the form Open Food Facts stores', async () => {
    const upcA = sources();
    await lookupBarcode('036000291452', 'upc_a', upcA.all);
    expect(upcA.calls.at(-1)).toBe('api:0036000291452');

    const upcE = sources();
    await lookupBarcode('04252614', 'upc_e', upcE.all);
    expect(upcE.calls.at(-1)).toBe('api:0042100005264');

    const ean8 = sources();
    await lookupBarcode('96385074', 'ean8', ean8.all);
    expect(ean8.calls.at(-1)).toBe('api:96385074');
  });

  it('uses a cached product without calling the API', async () => {
    const cached = product('7750182002363', 'Gaseosa');
    const { all, calls } = sources({
      cache: async () => ({ status: 'found', product: cached }),
    });
    expect(await lookupBarcode('7750182002363', 'ean13', all)).toEqual({
      status: 'found',
      food: offProductDetail(cached),
      source: 'off_cache',
    });
    expect(calls.some((c) => c.startsWith('api'))).toBe(false);
  });

  it('does not ask again for a code not found less than 7 days ago', async () => {
    const recent = sources({
      cache: async () => ({ status: 'not_found', fetchedAt: daysAgo(6.9) }),
    });
    expect(await lookupBarcode('7750182002363', 'ean13', recent.all)).toEqual({
      status: 'not_found',
      barcode: '7750182002363',
    });
    expect(recent.calls.some((c) => c.startsWith('api'))).toBe(false);

    const old = sources({ cache: async () => ({ status: 'not_found', fetchedAt: daysAgo(7) }) });
    await lookupBarcode('7750182002363', 'ean13', old.all);
    expect(old.calls.at(-1)).toBe('api:7750182002363');
  });

  it('keeps what the API answers in the cache', async () => {
    const fromApi = product('7750182002363', 'Chocolate');
    const found = sources({
      api: { fetchProduct: async () => ({ status: 'found', product: fromApi }) },
    });
    expect(await lookupBarcode('7750182002363', 'ean13', found.all)).toEqual({
      status: 'found',
      food: offProductDetail(fromApi),
      source: 'api',
    });
    expect(found.saved).toEqual([
      { code: '7750182002363', entry: { status: 'found', product: fromApi } },
    ]);

    const missing = sources();
    expect(await lookupBarcode('7750182002363', 'ean13', missing.all)).toEqual({
      status: 'not_found',
      barcode: '7750182002363',
    });
    expect(missing.saved).toEqual([{ code: '7750182002363', entry: { status: 'not_found' } }]);
  });

  it('treats a product with impossible values as not found', async () => {
    const { all, saved } = sources({
      api: { fetchProduct: async () => ({ status: 'invalid', reason: 'fatG > 100' }) },
    });
    expect((await lookupBarcode('7750182002363', 'ean13', all)).status).toBe('not_found');
    expect(saved).toEqual([{ code: '7750182002363', entry: { status: 'not_found' } }]);
  });

  it.each(['offline', 'rate_limited', 'server'] as const)(
    'does not block when the API is %s, and caches nothing',
    async (status) => {
      const { all, saved } = sources({
        api: { fetchProduct: async () => ({ status }) },
      });
      expect(await lookupBarcode('7750182002363', 'ean13', all)).toEqual({
        status,
        barcode: '7750182002363',
      });
      expect(saved).toEqual([]);
    },
  );
});
