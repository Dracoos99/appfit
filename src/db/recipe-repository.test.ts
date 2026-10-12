import {
  addSavedServing,
  getRecipe,
  listRecipes,
  removeRecipe,
  removeSavedServing,
  restoreRecipe,
  restoreSavedServing,
  savedServingsFor,
  saveRecipe,
} from './recipe-repository';
import { createTestUserDb, testEnv } from './testing/test-user-db';

const RECIPE = {
  name: 'Arroz con pollo de la casa',
  servings: 4,
  finalCookedGrams: 1800,
  items: [
    { origin: 'catalog' as const, foodKey: 'tpca:A12', amount: 400 },
    { origin: 'custom' as const, foodKey: 'own-1', amount: 600 },
    { origin: 'off' as const, foodKey: '7750236173896', amount: 250 },
  ],
};

describe('recipes', () => {
  it('saves a recipe with its ingredients in order and reads it back', () => {
    const db = createTestUserDb();
    const id = saveRecipe(db, testEnv(), RECIPE);

    const recipe = getRecipe(db, id);
    expect(recipe).toMatchObject({
      id,
      name: 'Arroz con pollo de la casa',
      servings: 4,
      finalCookedGrams: 1800,
    });
    expect(recipe?.items.map((i) => [i.origin, i.foodKey, i.amount])).toEqual([
      ['catalog', 'tpca:A12', 400],
      ['custom', 'own-1', 600],
      ['off', '7750236173896', 250],
    ]);
  });

  it('replaces the ingredients when a recipe is edited, keeping its id', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const id = saveRecipe(db, env, RECIPE);

    expect(
      saveRecipe(db, env, {
        ...RECIPE,
        id,
        name: 'Arroz con pollo',
        items: [{ origin: 'catalog', foodKey: 'tpca:B1', amount: 100 }],
      }),
    ).toBe(id);
    expect(getRecipe(db, id)).toMatchObject({ name: 'Arroz con pollo' });
    expect(getRecipe(db, id)?.items.map((i) => i.foodKey)).toEqual(['tpca:B1']);
  });

  it('lists recipes by name and removes them softly («Deshacer»)', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const b = saveRecipe(db, env, { ...RECIPE, name: 'Seco de res' });
    saveRecipe(db, env, { ...RECIPE, name: 'Ají de gallina' });

    expect(listRecipes(db).map((r) => r.name)).toEqual(['Ají de gallina', 'Seco de res']);
    removeRecipe(db, env, b);
    expect(listRecipes(db).map((r) => r.name)).toEqual(['Ají de gallina']);
    expect(getRecipe(db, b)).toBeUndefined();
    restoreRecipe(db, env, b);
    expect(getRecipe(db, b)?.items).toHaveLength(3);
  });
});

describe('saved servings', () => {
  it('keeps an amount of a food with a name, and removes it softly', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const ref = { origin: 'catalog' as const, foodKey: 'tpca:SS155' };
    const id = addSavedServing(db, env, ref, 'Mi plato de almuerzo', 380);
    addSavedServing(db, env, { origin: 'catalog', foodKey: 'tpca:B1' }, 'Otro', 50);

    expect(savedServingsFor(db, ref).map((s) => [s.label, s.amount])).toEqual([
      ['Mi plato de almuerzo', 380],
    ]);
    removeSavedServing(db, env, id);
    expect(savedServingsFor(db, ref)).toEqual([]);
    restoreSavedServing(db, env, id);
    expect(savedServingsFor(db, ref)).toHaveLength(1);
  });
});
