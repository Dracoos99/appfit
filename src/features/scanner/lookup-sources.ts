import { findCustomFoodByBarcode } from '@/db/diary-repository';
import { getOffCache, saveOffCache } from '@/db/off-cache-repository';
import type { RecordEnv } from '@/db/user-repository';
import { findCatalogFoodByBarcode } from '@/features/foods/catalog-repository';
import { loadFood, type FoodDatabases } from '@/features/foods/load-food';
import { findProductByBarcode } from '@/features/foods/off-repository';

import type { LookupSources } from './lookup';
import type { OffClient } from './off-api';

/** The sources of lookupBarcode over the app's three databases and the API. */
export function createLookupSources(
  dbs: FoodDatabases,
  env: RecordEnv,
  api: OffClient,
): LookupSources {
  return {
    async custom(codes) {
      const food = findCustomFoodByBarcode(dbs.user, codes);
      // loadFood gives a product without a label the values of its linked food.
      return food ? loadFood(dbs, { origin: 'custom', foodKey: food.id }) : null;
    },
    catalog: (codes) => findCatalogFoodByBarcode(dbs.catalog, codes),
    offDb: (codes) => findProductByBarcode(dbs.off, codes),
    cache: async (codes) => getOffCache(dbs.user, codes),
    api,
    saveCache: async (code, entry) => saveOffCache(dbs.user, env, code, entry),
    now: env.now,
  };
}
