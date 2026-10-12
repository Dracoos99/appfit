import type { SQLiteDatabase } from 'expo-sqlite';

import type { SearchItem } from '@/features/diary/search';

import { NUTRITION_SQL, valuesFromRow, type FoodDetail, type NutritionRow } from './food-detail';

// Products without a name can only be found by barcode (phase 4), so the text search skips them.
const SEARCH_SQL = `
SELECT p.barcode, p.name, p.brand, p.basis, p.energy_kcal
FROM products_fts
JOIN products p ON p.rowid = products_fts.rowid
WHERE products_fts MATCH ? AND p.name IS NOT NULL
ORDER BY rank
LIMIT 30
`;

/** Open Food Facts products of off.db (kept apart by its licence). */
export async function searchProducts(db: SQLiteDatabase, ftsQuery: string): Promise<SearchItem[]> {
  const rows = await db.getAllAsync<{
    barcode: string;
    name: string;
    brand: string | null;
    basis: '100g' | '100ml';
    energy_kcal: number | null;
  }>(SEARCH_SQL, [ftsQuery]);
  return rows.map((row) => ({
    origin: 'off',
    foodKey: row.barcode,
    name: row.name,
    brand: row.brand,
    groupCode: null,
    quality: 'label',
    basis: row.basis,
    energyKcal: row.energy_kcal,
  }));
}

export async function getProduct(db: SQLiteDatabase, barcode: string): Promise<FoodDetail | null> {
  const row = await db.getFirstAsync<
    NutritionRow & {
      barcode: string;
      name: string | null;
      brand: string | null;
      basis: '100g' | '100ml';
      needs_preparation: number;
    }
  >(
    `SELECT barcode, name, brand, basis, needs_preparation, ${NUTRITION_SQL}
     FROM products WHERE barcode = ?`,
    [barcode],
  );
  if (row === null) {
    return null;
  }
  return {
    origin: 'off',
    foodKey: row.barcode,
    source: 'off',
    kind: 'branded',
    name: row.name ?? row.barcode,
    brand: row.brand,
    groupCode: null,
    quality: 'label',
    basis: row.basis,
    values: valuesFromRow(row),
    needsPreparation: row.needs_preparation === 1,
    energyKcalMin: null,
    energyKcalMax: null,
    provenance: null,
    servings: [],
  };
}
