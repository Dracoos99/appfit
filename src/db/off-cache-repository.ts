import { and, eq, inArray, isNull } from 'drizzle-orm';

import type { NutritionValues } from '@/features/diary/nutrition';
import type { CacheEntry } from '@/features/scanner/lookup';
import type { OffProduct } from '@/features/scanner/off-normalize';

import { offCache } from './schema';
import { utcTimestamp } from './time';
import { newRecord, type RecordEnv, type UserDb } from './user-repository';

// off_cache: the answers of the Open Food Facts API, the private copy its licence allows
// (docs/02 §4). It is never mixed with catalog.db; the diary still copies the values.

type CacheRow = typeof offCache.$inferSelect;

function productOf(row: CacheRow): OffProduct {
  const values: NutritionValues = {
    energyKcal: row.energyKcal,
    proteinG: row.proteinG,
    fatG: row.fatG,
    carbsTotalG: row.carbsTotalG,
    carbsAvailG: row.carbsAvailG,
    fiberG: row.fiberG,
    sugarsG: row.sugarsG,
    satFatG: row.satFatG,
    sodiumMg: row.sodiumMg,
  };
  return {
    barcode: row.barcode,
    name: row.name,
    brand: row.brand,
    basis: row.basis ?? '100g',
    needsPreparation: row.needsPreparation,
    values,
  };
}

/** The cached answer for any of these forms of a barcode, in that order. */
export function getOffCache(db: UserDb, codes: string[]): CacheEntry | null {
  if (codes.length === 0) return null;
  const rows = db
    .select()
    .from(offCache)
    .where(and(inArray(offCache.barcode, codes), isNull(offCache.deletedAt)))
    .all();
  const row = codes.map((code) => rows.find((r) => r.barcode === code)).find(Boolean);
  if (row === undefined) return null;
  return row.status === 'found'
    ? { status: 'found', product: productOf(row) }
    : { status: 'not_found', fetchedAt: row.fetchedAt };
}

/** A product found earlier through the API, for the food detail (loadFood). */
export function getCachedProduct(db: UserDb, barcode: string): OffProduct | null {
  const entry = getOffCache(db, [barcode]);
  return entry?.status === 'found' ? entry.product : null;
}

/** The products found through the API, for the search by name. */
export function listCachedProducts(db: UserDb): OffProduct[] {
  return db
    .select()
    .from(offCache)
    .where(and(eq(offCache.status, 'found'), isNull(offCache.deletedAt)))
    .all()
    .map(productOf);
}

/** Keeps the latest answer for a code: one row per barcode. */
export function saveOffCache(
  db: UserDb,
  env: RecordEnv,
  barcode: string,
  entry: { status: 'found'; product: OffProduct } | { status: 'not_found' },
): void {
  const now = utcTimestamp(env.now());
  const product = entry.status === 'found' ? entry.product : null;
  const data = {
    status: entry.status,
    name: product?.name ?? null,
    brand: product?.brand ?? null,
    basis: product?.basis ?? null,
    needsPreparation: product?.needsPreparation ?? false,
    energyKcal: product?.values.energyKcal ?? null,
    proteinG: product?.values.proteinG ?? null,
    fatG: product?.values.fatG ?? null,
    carbsTotalG: product?.values.carbsTotalG ?? null,
    carbsAvailG: product?.values.carbsAvailG ?? null,
    fiberG: product?.values.fiberG ?? null,
    sugarsG: product?.values.sugarsG ?? null,
    satFatG: product?.values.satFatG ?? null,
    sodiumMg: product?.values.sodiumMg ?? null,
    fetchedAt: now,
  };
  db.insert(offCache)
    .values({ ...newRecord(env), barcode, ...data })
    .onConflictDoUpdate({
      target: offCache.barcode,
      set: { ...data, updatedAt: now, deletedAt: null },
    })
    .run();
}
