import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getCustomFood,
  listCustomFoods,
  type CustomFood,
  type FoodRef,
} from '@/db/diary-repository';
import { getCachedProduct } from '@/db/off-cache-repository';
import { getRecipe, listRecipes, type RecipeWithItems } from '@/db/recipe-repository';
import type { UserDb } from '@/db/user-repository';
import { NUTRIENT_KEYS, type NutritionValues } from '@/features/diary/nutrition';
import type { SearchItem } from '@/features/diary/search';
import { recipeServingGrams, recipeValues } from '@/features/recipes/recipe-calc';

import { getCatalogFood } from './catalog-repository';
import { offProductDetail, type FoodDetail } from './food-detail';
import { getProduct } from './off-repository';

export type FoodDatabases = { catalog: SQLiteDatabase; off: SQLiteDatabase; user: UserDb };

const NO_VALUES = Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, null])) as NutritionValues;

function customValues(food: CustomFood): NutritionValues {
  const values = {} as NutritionValues;
  for (const key of NUTRIENT_KEYS) {
    values[key] = food[key];
  }
  return values;
}

/**
 * The detail of an own food. A product without a nutrition label takes the values and the
 * basis of its linked catalog food (`linked`, null when it is no longer in the catalog).
 */
export function customFoodDetail(food: CustomFood, linked?: FoodDetail | null): FoodDetail {
  const isLinked = food.linkedOrigin !== null && food.linkedFoodKey !== null;
  const values = isLinked ? (linked?.values ?? NO_VALUES) : customValues(food);
  return {
    origin: 'custom',
    foodKey: food.id,
    source: 'custom',
    kind: null,
    name: food.name,
    brand: food.brand,
    groupCode: null,
    quality: null,
    basis: isLinked && linked ? linked.basis : food.basis,
    values,
    needsPreparation: false,
    energyKcalMin: null,
    energyKcalMax: null,
    provenance: null,
    servings: [],
    cookingFactors: [],
    servingAmount: food.servingAmount,
    linked: isLinked
      ? {
          foodKey: food.linkedFoodKey as string,
          name: linked?.name ?? null,
          quality: linked?.quality ?? null,
        }
      : null,
    recipe: null,
  };
}

async function ownFoodDetail(dbs: FoodDatabases, food: CustomFood): Promise<FoodDetail> {
  const linked =
    food.linkedOrigin === 'catalog' && food.linkedFoodKey !== null
      ? await getCatalogFood(dbs.catalog, food.linkedFoodKey)
      : null;
  return customFoodDetail(food, linked);
}

/** Every own food, by name, with the values of the linked ones. */
export async function loadCustomFoods(dbs: FoodDatabases): Promise<FoodDetail[]> {
  return Promise.all(listCustomFoods(dbs.user).map((food) => ownFoodDetail(dbs, food)));
}

/** An own recipe with its ingredients read now, and its values over the cooked weight. */
async function recipeDetail(dbs: FoodDatabases, recipe: RecipeWithItems): Promise<FoodDetail> {
  const foods = await Promise.all(
    recipe.items.map((item) => loadFood(dbs, { origin: item.origin, foodKey: item.foodKey })),
  );
  const values = recipeValues(
    recipe.items.map((item, i) => ({ amount: item.amount, food: foods[i] })),
    recipe.finalCookedGrams,
  );
  return {
    origin: 'recipe',
    foodKey: recipe.id,
    source: 'recipe',
    kind: null,
    name: recipe.name,
    brand: null,
    groupCode: null,
    quality: null,
    basis: '100g',
    values,
    needsPreparation: false,
    energyKcalMin: null,
    energyKcalMax: null,
    provenance: null,
    servings: [],
    cookingFactors: [],
    // One serving of the cooked dish, offered as a shortcut and as the first amount.
    servingAmount: recipeServingGrams(recipe),
    linked: null,
    recipe: {
      servings: recipe.servings,
      finalCookedGrams: recipe.finalCookedGrams,
      ingredients: recipe.items.map((item, i) => ({
        origin: item.origin,
        foodKey: item.foodKey,
        name: foods[i]?.name ?? null,
        amount: item.amount,
        basis: foods[i]?.basis ?? null,
      })),
    },
  };
}

/** Every own recipe, by name, with its values. */
export async function loadRecipes(dbs: FoodDatabases): Promise<FoodDetail[]> {
  const recipes = listRecipes(dbs.user).flatMap((row) => {
    const recipe = getRecipe(dbs.user, row.id);
    return recipe ? [recipe] : [];
  });
  return Promise.all(recipes.map((recipe) => recipeDetail(dbs, recipe)));
}

/** The search row of a loaded food (favorites are kept as references only). */
export function searchItemFromDetail(food: FoodDetail): SearchItem {
  return {
    origin: food.origin,
    foodKey: food.foodKey,
    name: food.name,
    brand: food.brand,
    groupCode: food.groupCode,
    quality: food.quality,
    basis: food.basis,
    energyKcal: food.values.energyKcal,
  };
}

/** A food by its stable reference, from whichever database holds it; null if it is gone. */
export async function loadFood(dbs: FoodDatabases, ref: FoodRef): Promise<FoodDetail | null> {
  switch (ref.origin) {
    case 'catalog':
      return getCatalogFood(dbs.catalog, ref.foodKey);
    case 'off': {
      // off.db first; a product found later through the API lives in off_cache.
      const product = await getProduct(dbs.off, ref.foodKey);
      if (product !== null) return product;
      const cached = getCachedProduct(dbs.user, ref.foodKey);
      return cached ? offProductDetail(cached) : null;
    }
    case 'custom': {
      const food = getCustomFood(dbs.user, ref.foodKey);
      return food ? ownFoodDetail(dbs, food) : null;
    }
    case 'recipe': {
      const recipe = getRecipe(dbs.user, ref.foodKey);
      return recipe ? recipeDetail(dbs, recipe) : null;
    }
  }
}
