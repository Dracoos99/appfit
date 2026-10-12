import { recipeFormSchema, type RecipeForm } from './recipe-form';

const form = (overrides: Partial<RecipeForm> = {}): RecipeForm => ({
  name: 'Arroz con pollo',
  servings: '4',
  finalCookedGrams: '1800',
  ingredients: [
    { origin: 'catalog', foodKey: 'tpca:A12', amount: '400' },
    { origin: 'custom', foodKey: 'own-1', amount: '600,5' },
  ],
  ...overrides,
});

const errorsOf = (input: RecipeForm) => {
  const result = recipeFormSchema.safeParse(input);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('recipeFormSchema', () => {
  it('reads the recipe with decimals typed with a comma or a point', () => {
    expect(recipeFormSchema.parse(form())).toEqual({
      name: 'Arroz con pollo',
      servings: 4,
      finalCookedGrams: 1800,
      items: [
        { origin: 'catalog', foodKey: 'tpca:A12', amount: 400 },
        { origin: 'custom', foodKey: 'own-1', amount: 600.5 },
      ],
    });
  });

  it('needs a name, whole servings and the cooked weight', () => {
    expect(errorsOf(form({ name: ' ', servings: '0', finalCookedGrams: '' }))).toEqual({
      name: 'recipe.nameError',
      servings: 'recipe.servingsError',
      finalCookedGrams: 'recipe.weightError',
    });
    expect(errorsOf(form({ servings: '2,5' }))).toEqual({ servings: 'recipe.servingsError' });
  });

  it('needs at least one ingredient, each with an amount', () => {
    expect(errorsOf(form({ ingredients: [] }))).toEqual({ ingredients: 'recipe.noIngredients' });
    expect(
      errorsOf(form({ ingredients: [{ origin: 'catalog', foodKey: 'tpca:A12', amount: '0' }] })),
    ).toEqual({ 'ingredients.0': 'recipe.amountError' });
  });
});
