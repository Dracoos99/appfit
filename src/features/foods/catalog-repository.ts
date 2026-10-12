import type { SQLiteDatabase } from 'expo-sqlite';

import type { SearchItem } from '@/features/diary/search';

import { NUTRITION_SQL, valuesFromRow, type FoodDetail, type NutritionRow } from './food-detail';

type SearchRow = {
  source: string;
  source_id: string;
  name: string;
  brand: string | null;
  group_code: string | null;
  quality: string;
  basis: '100g' | '100ml';
  energy_kcal: number | null;
  related_source_id: string | null;
};

// Same query as data-pipeline/src/pipeline/catalog_db.py, which tests it against the
// real catalog.
const SEARCH_SQL = `
SELECT f.source, f.source_id, f.name, f.brand, f.group_code, f.quality, f.basis, f.energy_kcal,
       f.related_source_id
FROM foods_fts
JOIN foods f ON f.id = foods_fts.rowid
WHERE foods_fts MATCH ?
ORDER BY rank
LIMIT 50
`;

/**
 * A standard recipe goes right before its group S menu estimate (docs/04, phase 6). Same
 * rule as recipes_before_estimates in data-pipeline/src/pipeline/catalog_db.py.
 */
export function recipesBeforeEstimates<
  R extends { source_id: string; quality: string; related_source_id: string | null },
>(rows: readonly R[]): R[] {
  const result = [...rows];
  for (const recipe of rows.filter((r) => r.quality === 'recipe' && r.related_source_id)) {
    const estimateAt = result.findIndex((r) => r.source_id === recipe.related_source_id);
    const recipeAt = result.indexOf(recipe);
    if (estimateAt !== -1 && estimateAt < recipeAt) {
      result.splice(recipeAt, 1);
      result.splice(estimateAt, 0, recipe);
    }
  }
  return result;
}

/** The diary's stable key of a catalog food: source + source_id ("tpca:SS155"). */
export function catalogKey(source: string, sourceId: string): string {
  return `${source}:${sourceId}`;
}

/** ftsQuery must come from toFtsQuery(), never straight from the text field. */
export async function searchCatalog(
  db: SQLiteDatabase,
  ftsQuery: string,
  now: () => number = () => performance.now(),
): Promise<SearchItem[]> {
  const started = now();
  const rows = await db.getAllAsync<SearchRow>(SEARCH_SQL, [ftsQuery]);
  if (__DEV__) {
    const elapsed = (now() - started).toFixed(1);
    console.log(`[search] ${ftsQuery} → ${rows.length} resultados en ${elapsed} ms`);
  }
  return recipesBeforeEstimates(rows).map((row) => ({
    origin: 'catalog',
    foodKey: catalogKey(row.source, row.source_id),
    name: row.name,
    brand: row.brand,
    groupCode: row.group_code,
    quality: row.quality,
    basis: row.basis,
    energyKcal: row.energy_kcal,
  }));
}

type FoodRow = NutritionRow & {
  id: number;
  source: 'tpca' | 'curated';
  source_id: string;
  name: string;
  brand: string | null;
  group_code: string | null;
  kind: 'generic' | 'dish' | 'branded';
  quality: string;
  basis: '100g' | '100ml';
  energy_kcal_min: number | null;
  energy_kcal_max: number | null;
  provenance: string | null;
};

/** A catalog food by its stable key, with its servings; null when it is no longer there. */
export async function getCatalogFood(
  db: SQLiteDatabase,
  foodKey: string,
): Promise<FoodDetail | null> {
  const separator = foodKey.indexOf(':');
  const source = foodKey.slice(0, separator);
  const sourceId = foodKey.slice(separator + 1);
  const row = await db.getFirstAsync<FoodRow>(
    `SELECT id, source, source_id, name, brand, group_code, kind, quality, basis,
            energy_kcal_min, energy_kcal_max, provenance, ${NUTRITION_SQL}
     FROM foods WHERE source = ? AND source_id = ?`,
    [source, sourceId],
  );
  if (row === null) {
    return null;
  }
  const servings = await db.getAllAsync<{ label: string; grams: number; is_default: number }>(
    'SELECT label, grams, is_default FROM food_servings WHERE food_id = ? ORDER BY is_default DESC, id',
    [row.id],
  );
  const provenance = row.provenance === null ? null : JSON.parse(row.provenance);
  // A standard recipe (phase 6) shows its ingredients, as raw grams of catalog foods.
  const ingredients =
    row.quality === 'recipe'
      ? await db.getAllAsync<{
          source: string;
          source_id: string;
          name: string;
          basis: '100g' | '100ml';
          grams_raw: number;
        }>(
          `SELECT f.source, f.source_id, f.name, f.basis, r.grams_raw
           FROM food_recipe_items r JOIN foods f ON f.source_id = r.ingredient_source_id
           WHERE r.food_id = ? ORDER BY r.rowid`,
          [row.id],
        )
      : [];
  // food_cooking_factors arrives with catalog.db schema 2; an older file has none.
  const hasFactors = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'food_cooking_factors'",
  );
  const factors = hasFactors
    ? await db.getAllAsync<{ method: string; cooked_to_raw_factor: number; source: string }>(
        'SELECT method, cooked_to_raw_factor, source FROM food_cooking_factors WHERE food_id = ? ORDER BY method',
        [row.id],
      )
    : [];
  return {
    origin: 'catalog',
    foodKey,
    source: row.source,
    kind: row.kind,
    name: row.name,
    brand: row.brand,
    groupCode: row.group_code,
    quality: row.quality,
    basis: row.basis,
    values: valuesFromRow(row),
    needsPreparation: false,
    energyKcalMin: row.energy_kcal_min,
    energyKcalMax: row.energy_kcal_max,
    provenance,
    servings: servings.map((s) => ({
      label: s.label,
      grams: s.grams,
      isDefault: s.is_default === 1,
    })),
    cookingFactors: factors.map((f) => ({
      method: f.method,
      factor: f.cooked_to_raw_factor,
      source: f.source,
    })),
    servingAmount: null,
    linked: null,
    recipe:
      row.quality === 'recipe' && provenance?.servings && provenance?.final_cooked_grams
        ? {
            servings: provenance.servings,
            finalCookedGrams: provenance.final_cooked_grams,
            ingredients: ingredients.map((item) => ({
              origin: 'catalog' as const,
              foodKey: catalogKey(item.source, item.source_id),
              name: item.name,
              amount: item.grams_raw,
              basis: item.basis,
            })),
          }
        : null,
  };
}

/** A catalog product with any of these forms of a barcode (barcodeCandidates), in that order. */
export async function findCatalogFoodByBarcode(
  db: SQLiteDatabase,
  codes: string[],
): Promise<FoodDetail | null> {
  for (const code of codes) {
    const row = await db.getFirstAsync<{ source: string; source_id: string }>(
      'SELECT source, source_id FROM foods WHERE barcode = ? ORDER BY id LIMIT 1',
      [code],
    );
    if (row !== null) return getCatalogFood(db, catalogKey(row.source, row.source_id));
  }
  return null;
}
