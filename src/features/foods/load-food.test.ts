import { createCustomFood, type CustomFoodData } from '@/db/diary-repository';
import { saveOffCache } from '@/db/off-cache-repository';
import { saveRecipe } from '@/db/recipe-repository';
import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';
import { createTestUserDb, testEnv } from '@/db/testing/test-user-db';

import { loadCustomFoods, loadFood, loadRecipes, type FoodDatabases } from './load-food';

const catalog = asyncSqlite(copyOfBundledDb('catalog.db'));
const off = asyncSqlite(copyOfBundledDb('off.db'));

function databases(): FoodDatabases {
  return { catalog, off, user: createTestUserDb() };
}

const ownFood = (overrides: Partial<CustomFoodData> = {}): CustomFoodData => ({
  name: 'Pan de la panadería',
  brand: null,
  barcode: null,
  basis: '100g',
  servingAmount: null,
  linkedOrigin: null,
  linkedFoodKey: null,
  energyKcal: 270,
  proteinG: null,
  fatG: null,
  carbsTotalG: null,
  carbsAvailG: null,
  fiberG: null,
  sugarsG: null,
  satFatG: null,
  sodiumMg: null,
  ...overrides,
});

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

describe('loadFood', () => {
  it('reads an Open Food Facts product from off.db, then from off_cache', async () => {
    const dbs = databases();
    expect((await loadFood(dbs, { origin: 'off', foodKey: '0041789002984' }))?.source).toBe('off');

    expect(await loadFood(dbs, { origin: 'off', foodKey: '7750000000017' })).toBeNull();
    saveOffCache(dbs.user, testEnv(), '7750000000017', {
      status: 'found',
      product: {
        barcode: '7750000000017',
        name: 'Galleta nueva',
        brand: 'Marca',
        basis: '100g',
        needsPreparation: false,
        values: { ...EMPTY, energyKcal: 480 },
      },
    });
    expect(await loadFood(dbs, { origin: 'off', foodKey: '7750000000017' })).toMatchObject({
      origin: 'off',
      foodKey: '7750000000017',
      name: 'Galleta nueva',
      values: { energyKcal: 480 },
    });
  });

  it('gives an own product its label serving', async () => {
    const dbs = databases();
    const id = createCustomFood(dbs.user, testEnv(), ownFood({ servingAmount: 30 }));
    expect(await loadFood(dbs, { origin: 'custom', foodKey: id })).toMatchObject({
      origin: 'custom',
      servingAmount: 30,
      linked: null,
      values: { energyKcal: 270 },
    });
  });

  it('gives a product without a label the values and basis of its linked food', async () => {
    const dbs = databases();
    const linkedFood = await loadFood(dbs, { origin: 'catalog', foodKey: 'tpca:A12' });
    const id = createCustomFood(
      dbs.user,
      testEnv(),
      ownFood({ energyKcal: null, linkedOrigin: 'catalog', linkedFoodKey: 'tpca:A12' }),
    );

    const food = await loadFood(dbs, { origin: 'custom', foodKey: id });
    expect(food).toMatchObject({
      origin: 'custom',
      foodKey: id,
      name: 'Pan de la panadería',
      basis: linkedFood?.basis,
      values: linkedFood?.values,
      linked: { foodKey: 'tpca:A12', name: linkedFood?.name, quality: 'table' },
    });
  });

  it('keeps a product whose linked food left the catalog, with no values', async () => {
    const dbs = databases();
    const id = createCustomFood(
      dbs.user,
      testEnv(),
      ownFood({ energyKcal: null, linkedOrigin: 'catalog', linkedFoodKey: 'tpca:NOPE' }),
    );
    expect(await loadFood(dbs, { origin: 'custom', foodKey: id })).toMatchObject({
      values: EMPTY,
      linked: { foodKey: 'tpca:NOPE', name: null, quality: null },
    });
  });
});

describe('loadCustomFoods', () => {
  it('lists the own foods with the values of the linked ones', async () => {
    const dbs = databases();
    const env = testEnv();
    createCustomFood(dbs.user, env, ownFood({ name: 'B propio' }));
    createCustomFood(
      dbs.user,
      env,
      ownFood({
        name: 'A enlazado',
        energyKcal: null,
        linkedOrigin: 'catalog',
        linkedFoodKey: 'tpca:A12',
      }),
    );

    const foods = await loadCustomFoods(dbs);
    expect(foods.map((f) => f.name)).toEqual(['A enlazado', 'B propio']);
    expect(foods[0].values.energyKcal).not.toBeNull();
  });
});

describe('loadFood with a recipe', () => {
  it('reads the ingredients now and calculates the values over the cooked weight', async () => {
    const dbs = databases();
    const rice = await loadFood(dbs, { origin: 'catalog', foodKey: 'tpca:A12' });
    const id = saveRecipe(dbs.user, testEnv(), {
      name: 'Mazamorra de cebada',
      servings: 2,
      finalCookedGrams: 600,
      items: [{ origin: 'catalog', foodKey: 'tpca:A12', amount: 150 }],
    });

    const recipe = await loadFood(dbs, { origin: 'recipe', foodKey: id });
    expect(recipe).toMatchObject({
      origin: 'recipe',
      source: 'recipe',
      name: 'Mazamorra de cebada',
      basis: '100g',
      servingAmount: 300,
      recipe: {
        servings: 2,
        finalCookedGrams: 600,
        ingredients: [{ foodKey: 'tpca:A12', name: rice?.name, amount: 150, basis: '100g' }],
      },
    });
    expect(recipe?.values.energyKcal).toBeCloseTo(
      ((rice?.values.energyKcal as number) * 150) / 600,
      10,
    );
  });

  it('lists the recipes for the search', async () => {
    const dbs = databases();
    saveRecipe(dbs.user, testEnv(), {
      name: 'Sopa',
      servings: 1,
      finalCookedGrams: 300,
      items: [{ origin: 'catalog', foodKey: 'tpca:A12', amount: 50 }],
    });
    expect((await loadRecipes(dbs)).map((r) => r.name)).toEqual(['Sopa']);
  });
});
