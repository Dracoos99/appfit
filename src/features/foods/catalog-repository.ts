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
};

// Same query as data-pipeline/src/pipeline/catalog_db.py, which tests it against the
// real catalog.
const SEARCH_SQL = `
SELECT f.source, f.source_id, f.name, f.brand, f.group_code, f.quality, f.basis, f.energy_kcal
FROM foods_fts
JOIN foods f ON f.id = foods_fts.rowid
WHERE foods_fts MATCH ?
ORDER BY rank
LIMIT 50
`;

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
  return rows.map((row) => ({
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
    provenance: row.provenance === null ? null : JSON.parse(row.provenance),
    servings: servings.map((s) => ({
      label: s.label,
      grams: s.grams,
      isDefault: s.is_default === 1,
    })),
    servingAmount: null,
    linked: null,
    recipe: null,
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
