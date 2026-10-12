import { NUTRIENT_KEYS, type NutritionValues } from '@/features/diary/nutrition';

// An own recipe (docs/04, phase 6): the values per 100 g are calculated over the final
// cooked weight, from the raw amounts of its ingredients. Nothing is estimated: a nutrient
// that any ingredient lacks is «sin dato» for the whole recipe (decided with the owner),
// and an ingredient that is no longer in its database leaves every value «sin dato».

export type RecipeIngredient = {
  /** Grams, or milliliters for a food per 100 ml (its own basis). */
  amount: number;
  /** null when the food is no longer in the catalog, off.db or the own foods. */
  food: { basis: '100g' | '100ml'; values: NutritionValues } | null;
};

const NO_VALUES = Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, null])) as NutritionValues;

export function recipeValues(
  ingredients: readonly RecipeIngredient[],
  finalCookedGrams: number,
): NutritionValues {
  if (ingredients.length === 0 || !(finalCookedGrams > 0)) return { ...NO_VALUES };
  const values = {} as NutritionValues;
  for (const key of NUTRIENT_KEYS) {
    let total = 0;
    let missing = false;
    for (const { amount, food } of ingredients) {
      const per100 = food?.values[key] ?? null;
      if (per100 === null) {
        missing = true;
        break;
      }
      total += (per100 * amount) / 100;
    }
    values[key] = missing ? null : (total * 100) / finalCookedGrams;
  }
  return values;
}

/** Grams of one serving of the cooked recipe. */
export function recipeServingGrams(recipe: { finalCookedGrams: number; servings: number }) {
  return recipe.finalCookedGrams / recipe.servings;
}
