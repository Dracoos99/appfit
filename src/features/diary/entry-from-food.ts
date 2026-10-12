import type { LocalDate } from '@/calc/types';
import type { DiaryEntryData, FoodRef, Meal } from '@/db/diary-repository';

import type { NutritionValues } from './nutrition';

/** A food as the diary sees it, from catalog.db, off.db or the own foods. */
export type FoodSnapshot = FoodRef & {
  name: string;
  brand: string | null;
  groupCode: string | null;
  /** Quality in the catalog; null for an own food. */
  quality: string | null;
  basis: '100g' | '100ml';
  values: NutritionValues;
};

/**
 * The entry copies the food as it is now, so a later correction of the catalog never
 * changes the history. The diary never reads the catalog again for a saved entry.
 */
export function entryFromFood(
  food: FoodSnapshot,
  where: { date: LocalDate; meal: Meal; amount: number },
): DiaryEntryData {
  return {
    date: where.date,
    meal: where.meal,
    origin: food.origin,
    foodKey: food.foodKey,
    name: food.name,
    brand: food.brand,
    groupCode: food.groupCode,
    quality: food.quality,
    basis: food.basis,
    amount: where.amount,
    ...food.values,
  };
}

/** A quick entry: no food and no amount; its values are for the whole entry. */
export function quickEntry(input: {
  date: LocalDate;
  meal: Meal;
  name: string;
  energyKcal: number;
  proteinG: number | null;
  fatG: number | null;
  carbsTotalG: number | null;
}): DiaryEntryData {
  return {
    date: input.date,
    meal: input.meal,
    origin: 'quick',
    foodKey: null,
    name: input.name,
    brand: null,
    groupCode: null,
    quality: null,
    basis: 'entry',
    amount: null,
    energyKcal: input.energyKcal,
    proteinG: input.proteinG,
    fatG: input.fatG,
    carbsTotalG: input.carbsTotalG,
    carbsAvailG: null,
    fiberG: null,
    sugarsG: null,
    satFatG: null,
    sodiumMg: null,
  };
}
