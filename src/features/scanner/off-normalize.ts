import type { NutritionValues } from '@/features/diary/nutrition';

// The rules of data-pipeline/src/pipeline/normalize_off.py, for the products the app reads
// from the Open Food Facts API (docs/02 §4). Nothing is estimated: energy only from
// energy-kcal, sodium only from sodium (never from salt), and a missing value stays missing.
// Change both files together; their tests are mirrors.

/** The fields the app asks the API v3 for (off-api.ts). */
export type OffApiProduct = {
  product_name?: string | null;
  product_name_es?: string | null;
  lang?: string | null;
  brands?: string | null;
  nutrition_data_per?: string | null;
  product_quantity_unit?: string | null;
  categories_tags?: string[] | null;
  nutriments?: Record<string, number | string | null | undefined> | null;
};

/** A product as off.db and off_cache keep it. */
export type OffProduct = {
  barcode: string;
  name: string | null;
  brand: string | null;
  basis: '100g' | '100ml';
  needsPreparation: boolean;
  values: NutritionValues;
};

export type NormalizedOff = { ok: true; product: OffProduct } | { ok: false; reason: string };

export const OFF_API_FIELDS = [
  'product_name',
  'product_name_es',
  'lang',
  'brands',
  'nutrition_data_per',
  'product_quantity_unit',
  'categories_tags',
  'nutriments',
] as const;

const GTIN = /^(\d{8}|\d{12}|\d{13})$/;

// Nutrient -> key of `nutriments`, per 100 g (per 100 ml for liquids). The one carbohydrate
// value of Open Food Facts is the label's, total carbohydrates on Peruvian labels.
const NUTRIENTS = {
  energyKcal: 'energy-kcal_100g',
  proteinG: 'proteins_100g',
  fatG: 'fat_100g',
  carbsTotalG: 'carbohydrates_100g',
  fiberG: 'fiber_100g',
  sugarsG: 'sugars_100g',
  satFatG: 'saturated-fat_100g',
} as const;

const GRAM_LIMITED = ['proteinG', 'fatG', 'carbsTotalG', 'fiberG', 'sugarsG', 'satFatG'] as const;
// Pure fat is 900 kcal per 100 g with the Atwater factor; some oil labels declare 929.
const MAX_KCAL = 950;

const BEVERAGE = 'en:beverages';
const TO_PREPARE = new Set([
  'en:beverage-preparations',
  'en:instant-beverages',
  'en:dehydrated-beverages',
  'en:dried-products-to-be-rehydrated',
  'en:syrups',
  'en:instant-coffees',
  'en:cocoa-and-chocolate-powders',
]);

function number(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

const text = (value: string | null | undefined) => value?.trim() || null;

/** Liquid or solid by the declared net content first (INACAL GP 110:2022, 4.1.2). */
function basis(product: OffApiProduct, needsPreparation: boolean): '100g' | '100ml' {
  if (product.nutrition_data_per === '100ml' || product.product_quantity_unit === 'ml') {
    return '100ml';
  }
  if (product.product_quantity_unit === 'g' || needsPreparation) return '100g';
  return product.categories_tags?.includes(BEVERAGE) ? '100ml' : '100g';
}

function impossible(values: NutritionValues): string | null {
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value < 0) return `${key} negativo (${value})`;
  }
  for (const key of GRAM_LIMITED) {
    const value = values[key];
    if (value !== null && value > 100) return `${key} > 100 g por 100 g (${value})`;
  }
  if (values.sodiumMg !== null && values.sodiumMg > 100_000) {
    return `sodio > 100 g por 100 g (${values.sodiumMg} mg)`;
  }
  if (values.energyKcal !== null && values.energyKcal > MAX_KCAL) {
    return `energía > ${MAX_KCAL} kcal (${values.energyKcal})`;
  }
  return null;
}

export function normalizeOffProduct(code: string, product: OffApiProduct): NormalizedOff {
  if (!GTIN.test(code)) {
    return { ok: false, reason: 'el código no es un GTIN (EAN-8, UPC-A o EAN-13)' };
  }
  const nutriments = product.nutriments ?? {};
  const sodiumG = number(nutriments['sodium_100g']);
  const values: NutritionValues = {
    energyKcal: number(nutriments[NUTRIENTS.energyKcal]),
    proteinG: number(nutriments[NUTRIENTS.proteinG]),
    fatG: number(nutriments[NUTRIENTS.fatG]),
    carbsTotalG: number(nutriments[NUTRIENTS.carbsTotalG]),
    carbsAvailG: null,
    fiberG: number(nutriments[NUTRIENTS.fiberG]),
    sugarsG: number(nutriments[NUTRIENTS.sugarsG]),
    satFatG: number(nutriments[NUTRIENTS.satFatG]),
    // Unit change only; rounding to 6 decimals drops the float noise of the product.
    sodiumMg: sodiumG === null ? null : Math.round(sodiumG * 1000 * 1e6) / 1e6,
  };
  const reason = impossible(values);
  if (reason !== null) return { ok: false, reason };

  const needsPreparation = (product.categories_tags ?? []).some((tag) => TO_PREPARE.has(tag));
  return {
    ok: true,
    product: {
      barcode: code,
      name: text(product.product_name_es) ?? text(product.product_name),
      brand: text(product.brands),
      basis: basis(product, needsPreparation),
      needsPreparation,
      values,
    },
  };
}
