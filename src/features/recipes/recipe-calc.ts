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

export type CookedEstimateItem = {
  /** Raw grams, or milliliters for a food per 100 ml. */
  amount: number;
  basis: '100g' | '100ml';
  /** TAFERA table II for the chosen cooking method (raw = cooked × factor); null without one. */
  factor: number | null;
};

/**
 * Proposes the final cooked weight of a recipe (F6-11, decided with the owner): each
 * ingredient with a factor counts as raw ÷ factor, and one without (oil, salt, water) counts
 * its raw weight unchanged. `unchanged` lists those indexes so the screen can say so; the
 * person can still correct the weight. No estimate with an ingredient in ml, since passing
 * from ml to g would need a density (F3-1).
 */
export function estimateCookedGrams(
  items: readonly CookedEstimateItem[],
): { grams: number; unchanged: number[] } | null {
  if (items.length === 0) return null;
  let grams = 0;
  const unchanged: number[] = [];
  for (const [index, { amount, basis, factor }] of items.entries()) {
    if (basis !== '100g' || !(amount > 0)) return null;
    if (factor === null) {
      unchanged.push(index);
      grams += amount;
    } else if (factor > 0) {
      grams += amount / factor;
    } else {
      return null;
    }
  }
  return { grams, unchanged };
}

export type RecipeCookedEstimate =
  { kind: 'pending' } | { kind: 'ml' } | { kind: 'estimated'; grams: number; unchanged: number[] };

/**
 * What the recipe screen shows while estimating: nothing until every amount is typed and
 * every ingredient is still in its database, the reason when an ingredient is in ml, or
 * the estimate.
 */
export function recipeCookedEstimate(
  rows: readonly {
    amount: number | null;
    food: { basis: '100g' | '100ml' } | null;
    factor: number | null;
  }[],
): RecipeCookedEstimate {
  if (rows.length === 0 || rows.some((row) => row.amount === null || row.food === null)) {
    return { kind: 'pending' };
  }
  if (rows.some((row) => row.food?.basis === '100ml')) return { kind: 'ml' };
  const estimate = estimateCookedGrams(
    rows.map((row) => ({
      amount: row.amount as number,
      basis: '100g' as const,
      factor: row.factor,
    })),
  );
  return estimate === null ? { kind: 'pending' } : { kind: 'estimated', ...estimate };
}
