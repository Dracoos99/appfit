import type { SQLiteDatabase } from 'expo-sqlite';

import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';

import {
  findCatalogFoodByBarcode,
  getCatalogFood,
  recipesBeforeEstimates,
  searchCatalog,
} from './catalog-repository';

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

describe('phase 6 in catalog.db', () => {
  /** A copy of the bundled catalog with a standard recipe and a cooking factor (schema 2). */
  function catalogWithRecipe() {
    const raw = copyOfBundledDb('catalog.db');
    const nextId = (raw.prepare('SELECT MAX(id) + 1 AS id FROM foods').get() as { id: number }).id;
    raw
      .prepare(
        `INSERT INTO foods (id, source, source_id, source_version, kind, name, group_code, basis,
           energy_kcal, quality, related_source_id, provenance)
         VALUES (?, 'curated', 'dish-lomo-saltado', 'Recetas estándar de AppFit', 'dish',
           'Lomo saltado con arroz', NULL, '100g', 150, 'recipe', 'SS155', ?)`,
      )
      .run(
        nextId,
        JSON.stringify({
          recipe_source: 'CENAN, recetario, p. 30',
          servings: 4,
          final_cooked_grams: 1600,
        }),
      );
    raw
      .prepare(
        "INSERT INTO foods_fts (rowid, name, aliases, brand) VALUES (?, 'Lomo saltado con arroz', '', '')",
      )
      .run(nextId);
    raw
      .prepare(
        'INSERT INTO food_recipe_items (food_id, ingredient_source_id, grams_raw) VALUES (?, ?, ?)',
      )
      .run(nextId, 'A12', 300);
    raw
      .prepare(
        "INSERT INTO food_servings (food_id, label, grams, source, is_default) VALUES (?, '1 porción', 400, 'CENAN', 1)",
      )
      .run(nextId);
    raw.exec(`CREATE TABLE food_cooking_factors (food_id INTEGER NOT NULL, method TEXT NOT NULL,
      cooked_to_raw_factor REAL NOT NULL, source TEXT NOT NULL, PRIMARY KEY (food_id, method))`);
    const a12 = (
      raw.prepare("SELECT id FROM foods WHERE source_id = 'A12'").get() as { id: number }
    ).id;
    raw
      .prepare("INSERT INTO food_cooking_factors VALUES (?, 'hervido', 0.4, 'TAFERA tabla II')")
      .run(a12);
    return asyncSqlite(raw);
  }

  it('puts a standard recipe right before its menu estimate in the search', async () => {
    const db = catalogWithRecipe();
    const keys = (await searchCatalog(db, '"lomo"* AND "saltado"*')).map((f) => f.foodKey);
    expect(keys.indexOf('curated:dish-lomo-saltado')).toBe(keys.indexOf('tpca:SS155') - 1);
  });

  it('reads a standard recipe with its ingredients, its serving and its source', async () => {
    const db = catalogWithRecipe();
    const ingredient = await getCatalogFood(db, 'tpca:A12');
    const recipe = await getCatalogFood(db, 'curated:dish-lomo-saltado');

    expect(recipe).toMatchObject({
      source: 'curated',
      quality: 'recipe',
      provenance: { recipe_source: 'CENAN, recetario, p. 30' },
      servings: [{ label: '1 porción', grams: 400, isDefault: true }],
      recipe: {
        servings: 4,
        finalCookedGrams: 1600,
        ingredients: [
          {
            origin: 'catalog',
            foodKey: 'tpca:A12',
            name: ingredient?.name,
            amount: 300,
            basis: '100g',
          },
        ],
      },
    });
  });

  it('reads the cooking factors when the catalog has them, and none in an older catalog', async () => {
    expect((await getCatalogFood(catalogWithRecipe(), 'tpca:A12'))?.cookingFactors).toEqual([
      { method: 'hervido', factor: 0.4, source: 'TAFERA tabla II' },
    ]);
    const older = asyncSqlite(copyOfBundledDb('catalog.db'));
    expect((await getCatalogFood(older, 'tpca:A12'))?.cookingFactors).toEqual([]);
  });
});

describe('recipesBeforeEstimates', () => {
  const row = (source_id: string, quality: string, related_source_id: string | null = null) => ({
    source_id,
    quality,
    related_source_id,
  });

  it('moves a recipe right before its menu estimate, and nothing else', () => {
    const rows = [
      row('SE74', 'menu_estimate'),
      row('C55', 'table'),
      row('dish-a', 'recipe', 'SE74'),
      row('dish-b', 'recipe', 'SS1'),
    ];
    expect(recipesBeforeEstimates(rows).map((r) => r.source_id)).toEqual([
      'dish-a',
      'SE74',
      'C55',
      'dish-b',
    ]);
    const ahead = [rows[2], rows[0], rows[1]];
    expect(recipesBeforeEstimates(ahead)).toEqual(ahead);
  });
});
