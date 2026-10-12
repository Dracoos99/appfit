import type { SQLiteDatabase } from 'expo-sqlite';

import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';

import { findCatalogFoodByBarcode, getCatalogFood, searchCatalog } from './catalog-repository';

describe('searchCatalog', () => {
  let log: jest.SpyInstance;
  beforeEach(() => {
    log = jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => {
    log.mockRestore();
  });

  const row = {
    source: 'tpca',
    source_id: 'SS155',
    name: 'Lomo saltado con arroz',
    brand: null,
    group_code: 'SS',
    quality: 'menu_estimate',
    basis: '100g',
    energy_kcal: 161,
  };

  it('binds the FTS query as a parameter and maps the rows with their stable key', async () => {
    const getAllAsync = jest
      .fn()
      .mockResolvedValue([row, { ...row, source_id: 'B1', energy_kcal: null }]);
    const db = { getAllAsync } as unknown as SQLiteDatabase;

    const foods = await searchCatalog(db, '"lomo"*');

    expect(getAllAsync).toHaveBeenCalledWith(expect.stringContaining('MATCH ?'), ['"lomo"*']);
    expect(foods[0]).toEqual({
      origin: 'catalog',
      foodKey: 'tpca:SS155',
      name: 'Lomo saltado con arroz',
      brand: null,
      groupCode: 'SS',
      quality: 'menu_estimate',
      basis: '100g',
      energyKcal: 161,
    });
    expect(foods[1].energyKcal).toBeNull();
  });

  it('logs how long each query took in development', async () => {
    const db = { getAllAsync: jest.fn().mockResolvedValue([row]) } as unknown as SQLiteDatabase;
    const clock = jest.fn().mockReturnValueOnce(1000).mockReturnValueOnce(1012.34);

    await searchCatalog(db, '"lomo"*', clock);

    expect(log).toHaveBeenCalledWith('[search] "lomo"* → 1 resultados en 12.3 ms');
  });

  it('finds accented names in the bundled catalog.db', async () => {
    const db = asyncSqlite(copyOfBundledDb('catalog.db'));

    const names = (await searchCatalog(db, '"aji"*')).map((food) => food.name);

    expect(names.some((name) => name.toLowerCase().includes('ají'))).toBe(true);
  });
});

describe('getCatalogFood (bundled catalog.db)', () => {
  const db = asyncSqlite(copyOfBundledDb('catalog.db'));

  it('reads a group S dish with its energy range and strata', async () => {
    const dish = await getCatalogFood(db, 'tpca:SS155');

    expect(dish).toMatchObject({
      origin: 'catalog',
      foodKey: 'tpca:SS155',
      source: 'tpca',
      kind: 'dish',
      name: 'Lomo saltado con arroz',
      quality: 'menu_estimate',
      basis: '100g',
      energyKcalMin: 147,
      energyKcalMax: 189,
      provenance: { method: 'median_of_strata', strata: ['A', 'B', 'C', 'D', 'E'] },
    });
    expect(dish?.values.energyKcal).toBe(161);
  });

  it('keeps the footnote origin of an imputed food', async () => {
    const quail = await getCatalogFood(db, 'tpca:F73');

    expect(quail?.provenance).toEqual({ tpca_note: '**', origin: 'Tabla Boliviana 2005' });
  });

  it('returns null for a key that is not in the catalog', async () => {
    expect(await getCatalogFood(db, 'tpca:Z999')).toBeNull();
  });
});

describe('findCatalogFoodByBarcode', () => {
  it('finds a catalog product by any form of its code', async () => {
    const raw = copyOfBundledDb('catalog.db');
    // The catalog has no products with barcode yet (phase 6 may add some): give one a code.
    raw
      .prepare(
        "UPDATE foods SET barcode = '7750182002363' WHERE source = 'tpca' AND source_id = 'A12'",
      )
      .run();
    const db = asyncSqlite(raw);

    expect(await findCatalogFoodByBarcode(db, ['7750182002363'])).toMatchObject({
      origin: 'catalog',
      foodKey: 'tpca:A12',
    });
    expect(await findCatalogFoodByBarcode(db, ['0000000000000'])).toBeNull();
    expect(await findCatalogFoodByBarcode(db, [])).toBeNull();
  });
});
