import type { FoodSnapshot } from '@/features/diary/entry-from-food';
import { NUTRIENT_KEYS, type NutritionValues } from '@/features/diary/nutrition';
import type { OffProduct } from '@/features/scanner/off-normalize';

/** A serving of catalog.db (food_servings): label and weight in grams. */
export type Serving = { label: string; grams: number; isDefault: boolean };

/** Everything the food detail shows, from catalog.db, off.db or the own foods. */
export type FoodDetail = FoodSnapshot & {
  /** Where the values come from, for the confidence label. */
  source: 'tpca' | 'curated' | 'off' | 'custom' | 'recipe';
  kind: 'generic' | 'dish' | 'branded' | null;
  /** Sold to be prepared (powder, concentrate): its octagons would apply once prepared. */
  needsPreparation: boolean;
  /** Energy range of a group S dish across strata. */
  energyKcalMin: number | null;
  energyKcalMax: number | null;
  /** catalog.db provenance: footnote origin of the TPCA, strata used. */
  provenance: {
    tpca_note?: string;
    origin?: string;
    strata?: string[];
    /** A standard recipe (phase 6): where it was taken from, its servings and cooked weight. */
    recipe_source?: string;
    servings?: number;
    final_cooked_grams?: number;
    /** Nutrients the recipe's source leaves without amount (salt «con moderación»). */
    missing?: string[];
    /** The variants of a standard recipe (F6-12), the preselected one first. */
    variants?: { source_id: string; label: string }[];
    variant_of?: string;
    /** Nutrients completed from USDA (phase 6), with the FoodData Central id. */
    /** A recipe notes the ingredients that brought the value instead of an fdc_id. */
    completed?: Record<string, { source: string; fdc_id?: number; ingredients?: string[] }>;
  } | null;
  servings: Serving[];
  /** TAFERA table II (phase 6): raw grams = cooked grams × factor, per cooking method. */
  cookingFactors: { method: string; factor: number; source: string }[];
  /** The serving on the label of an own product, in g or ml per the basis (phase 4). */
  servingAmount: number | null;
  /**
   * An own product without a nutrition label takes its values and basis from this catalog
   * food. `name` is null when the food is no longer in the catalog.
   */
  linked: { foodKey: string; name: string | null; quality: string | null } | null;
  /** An own recipe (phase 6): its servings, cooked weight and ingredients as they are now. */
  recipe: {
    servings: number;
    finalCookedGrams: number;
    ingredients: {
      origin: 'catalog' | 'off' | 'custom';
      foodKey: string;
      /** null when the food is no longer in its database. */
      name: string | null;
      amount: number;
      basis: '100g' | '100ml' | null;
    }[];
  } | null;
};

type NutritionRow = {
  energy_kcal: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_total_g: number | null;
  carbs_avail_g: number | null;
  fiber_g: number | null;
  sugars_g: number | null;
  sat_fat_g: number | null;
  sodium_mg: number | null;
};

const COLUMN: Record<keyof NutritionValues, keyof NutritionRow> = {
  energyKcal: 'energy_kcal',
  proteinG: 'protein_g',
  fatG: 'fat_g',
  carbsTotalG: 'carbs_total_g',
  carbsAvailG: 'carbs_avail_g',
  fiberG: 'fiber_g',
  sugarsG: 'sugars_g',
  satFatG: 'sat_fat_g',
  sodiumMg: 'sodium_mg',
};

/** The nine nutritional columns shared by foods, products and own foods. */
export const NUTRITION_SQL = Object.values(COLUMN).join(', ');

export function valuesFromRow(row: NutritionRow): NutritionValues {
  const values = {} as NutritionValues;
  for (const key of NUTRIENT_KEYS) {
    values[key] = row[COLUMN[key]];
  }
  return values;
}

export type { NutritionRow };

/** The detail of an Open Food Facts product, from off.db, off_cache or the API. */
export function offProductDetail(product: OffProduct): FoodDetail {
  return {
    origin: 'off',
    foodKey: product.barcode,
    source: 'off',
    kind: 'branded',
    // A product without a name can only be found by its code, so the code names it.
    name: product.name ?? product.barcode,
    brand: product.brand,
    groupCode: null,
    quality: 'label',
    basis: product.basis,
    values: product.values,
    needsPreparation: product.needsPreparation,
    energyKcalMin: null,
    energyKcalMax: null,
    provenance: null,
    servings: [],
    cookingFactors: [],
    servingAmount: null,
    linked: null,
    recipe: null,
  };
}
