import { addEntry, getEntry } from '@/db/diary-repository';
import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';
import { createTestUserDb, testEnv } from '@/db/testing/test-user-db';
import { getCatalogFood } from '@/features/foods/catalog-repository';

import { entryFromFood } from './entry-from-food';
import { entryValues } from './nutrition';

// docs/04 phase 3: correcting a value in the catalog does not change entries already saved.
it('correcting the catalog does not change a saved entry', async () => {
  const catalogFile = copyOfBundledDb('catalog.db');
  const catalog = asyncSqlite(catalogFile);
  const userDb = createTestUserDb();

  const food = await getCatalogFood(catalog, 'tpca:SS155');
  if (food === null) throw new Error('SS155 should be in the catalog');
  const id = addEntry(
    userDb,
    testEnv(),
    entryFromFood(food, { date: '2026-10-11', meal: 'lunch', amount: 350 }),
  );

  // A new catalog corrects the dish.
  catalogFile
    .prepare(
      "UPDATE foods SET energy_kcal = 999, name = 'Corregido' WHERE source = 'tpca' AND source_id = 'SS155'",
    )
    .run();
  expect((await getCatalogFood(catalog, 'tpca:SS155'))?.values.energyKcal).toBe(999);

  const saved = getEntry(userDb, id);
  expect(saved).toMatchObject({ name: 'Lomo saltado con arroz', energyKcal: 161 });
  if (!saved) throw new Error('entry missing');
  expect(entryValues(saved).energyKcal).toBeCloseTo(563.5, 9);
});
