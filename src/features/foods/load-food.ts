import type { SQLiteDatabase } from 'expo-sqlite';

import { getCustomFood, type CustomFood, type FoodRef } from '@/db/diary-repository';
import type { UserDb } from '@/db/user-repository';
import { NUTRIENT_KEYS, type NutritionValues } from '@/features/diary/nutrition';
import type { SearchItem } from '@/features/diary/search';

import { getCatalogFood } from './catalog-repository';
import type { FoodDetail } from './food-detail';
import { getProduct } from './off-repository';

export type FoodDatabases = { catalog: SQLiteDatabase; off: SQLiteDatabase; user: UserDb };

function customValues(food: CustomFood): NutritionValues {
  const values = {} as NutritionValues;
  for (const key of NUTRIENT_KEYS) {
    values[key] = food[key];
  }
  return values;
}

export function customFoodDetail(food: CustomFood): FoodDetail {
  return {
    origin: 'custom',
    foodKey: food.id,
    source: 'custom',
    kind: null,
    name: food.name,
    brand: food.brand,
    groupCode: null,
    quality: null,
    basis: food.basis,
    values: customValues(food),
    needsPreparation: false,
    energyKcalMin: null,
    energyKcalMax: null,
    provenance: null,
    servings: [],
  };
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
    case 'off':
      return getProduct(dbs.off, ref.foodKey);
    case 'custom': {
      const food = getCustomFood(dbs.user, ref.foodKey);
      return food ? customFoodDetail(food) : null;
    }
  }
}
