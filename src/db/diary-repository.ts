import { and, asc, between, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';

import type { LocalDate } from '@/calc/types';

import { customFoods, dayStatus, diaryEntries, favorites } from './schema';
import { utcTimestamp } from './time';
import { newRecord, type RecordEnv, type UserDb } from './user-repository';

type SyncColumns = 'id' | 'createdAt' | 'updatedAt' | 'deletedAt';
export type DiaryEntry = typeof diaryEntries.$inferSelect;
export type DiaryEntryData = Omit<typeof diaryEntries.$inferInsert, SyncColumns>;
export type Meal = DiaryEntry['meal'];
export type Origin = DiaryEntry['origin'];
export type CustomFood = typeof customFoods.$inferSelect;
export type CustomFoodData = Omit<typeof customFoods.$inferInsert, SyncColumns>;

/** A food by its stable identity: origin + key (never the catalog's numeric id). */
export type FoodRef = { origin: Exclude<Origin, 'quick'>; foodKey: string };

export const MEALS: readonly Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

const notDeleted = isNull(diaryEntries.deletedAt);

// --- Entries ---

/** The entries of a day, in the order they were logged; reusable with useLiveQuery. */
export function dayEntriesQuery(db: UserDb, date: LocalDate) {
  return db
    .select()
    .from(diaryEntries)
    .where(and(eq(diaryEntries.date, date), notDeleted))
    .orderBy(asc(diaryEntries.createdAt), asc(sql`rowid`));
}

export function dayEntries(db: UserDb, date: LocalDate): DiaryEntry[] {
  return dayEntriesQuery(db, date).all();
}

export function getEntry(db: UserDb, id: string): DiaryEntry | undefined {
  return db.select().from(diaryEntries).where(eq(diaryEntries.id, id)).get();
}

/** The entries from one day to another, both included (Progress); reusable with useLiveQuery. */
export function entriesBetweenQuery(db: UserDb, from: LocalDate, to: LocalDate) {
  return db
    .select()
    .from(diaryEntries)
    .where(and(between(diaryEntries.date, from, to), notDeleted))
    .orderBy(asc(diaryEntries.date), asc(diaryEntries.createdAt), asc(sql`rowid`));
}

export function entriesBetween(db: UserDb, from: LocalDate, to: LocalDate): DiaryEntry[] {
  return entriesBetweenQuery(db, from, to).all();
}

/** Every entry that was not removed, for the CSV export. */
export function allEntries(db: UserDb): DiaryEntry[] {
  return db
    .select()
    .from(diaryEntries)
    .where(notDeleted)
    .orderBy(asc(diaryEntries.date), asc(diaryEntries.createdAt), asc(sql`rowid`))
    .all();
}

/** Logs an entry and returns its id. */
export function addEntry(db: UserDb, env: RecordEnv, data: DiaryEntryData): string {
  const record = newRecord(env);
  db.insert(diaryEntries)
    .values({ ...record, ...data })
    .run();
  return record.id;
}

/** Changes the amount or the meal. The copied values stay as they were logged. */
export function updateEntry(
  db: UserDb,
  env: RecordEnv,
  id: string,
  changes: { amount?: number | null; meal?: Meal },
): void {
  db.update(diaryEntries)
    .set({ ...changes, updatedAt: utcTimestamp(env.now()) })
    .where(eq(diaryEntries.id, id))
    .run();
}

/** Soft delete: the entry can come back with restoreEntry ("Deshacer"). */
export function removeEntry(db: UserDb, env: RecordEnv, id: string): void {
  const now = utcTimestamp(env.now());
  db.update(diaryEntries)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(diaryEntries.id, id))
    .run();
}

export function restoreEntry(db: UserDb, env: RecordEnv, id: string): void {
  db.update(diaryEntries)
    .set({ deletedAt: null, updatedAt: utcTimestamp(env.now()) })
    .where(eq(diaryEntries.id, id))
    .run();
}

function copyEntries(
  db: UserDb,
  env: RecordEnv,
  source: DiaryEntry[],
  target: (entry: DiaryEntry) => { date: LocalDate; meal: Meal },
): string[] {
  const ids: string[] = [];
  db.transaction((tx) => {
    for (const entry of source) {
      const { id: _id, createdAt: _c, updatedAt: _u, deletedAt: _d, ...data } = entry;
      const record = newRecord(env);
      tx.insert(diaryEntries)
        .values({ ...record, ...data, ...target(entry) })
        .run();
      ids.push(record.id);
    }
  });
  return ids;
}

/** Copies the entries of one meal; returns the new ids (for «Deshacer»). */
export function copyMeal(
  db: UserDb,
  env: RecordEnv,
  from: { fromDate: LocalDate; fromMeal: Meal; toDate: LocalDate; toMeal: Meal },
): string[] {
  const source = dayEntries(db, from.fromDate).filter((entry) => entry.meal === from.fromMeal);
  return copyEntries(db, env, source, () => ({ date: from.toDate, meal: from.toMeal }));
}

/** Copies every entry of a day, each to the same meal. */
export function copyDay(
  db: UserDb,
  env: RecordEnv,
  fromDate: LocalDate,
  toDate: LocalDate,
): string[] {
  return copyEntries(db, env, dayEntries(db, fromDate), (entry) => ({
    date: toDate,
    meal: entry.meal,
  }));
}

/** Days with entries, newest first, to choose where to copy from. */
export function recentDaysWithEntries(
  db: UserDb,
  options: { except?: LocalDate; limit: number },
): LocalDate[] {
  return db
    .selectDistinct({ date: diaryEntries.date })
    .from(diaryEntries)
    .where(and(notDeleted, options.except ? ne(diaryEntries.date, options.except) : undefined))
    .orderBy(desc(diaryEntries.date))
    .limit(options.limit)
    .all()
    .map((row) => row.date);
}

// --- What the person logs often ---

export type HistoryFood = FoodRef & {
  name: string;
  brand: string | null;
  groupCode: string | null;
  quality: string | null;
  basis: DiaryEntry['basis'];
  energyKcal: number | null;
  /** Amount of the most recent entry. */
  amount: number | null;
  uses: number;
};

/** Recent (last use) and frequent (most uses) foods, from the entries; quick entries excluded. */
export function foodHistory(db: UserDb, options: { limit: number }) {
  const rows = db
    .select()
    .from(diaryEntries)
    .where(and(notDeleted, ne(diaryEntries.origin, 'quick')))
    .orderBy(desc(diaryEntries.createdAt), desc(sql`rowid`))
    .all();

  const byFood = new Map<string, HistoryFood>();
  for (const row of rows) {
    if (row.foodKey === null || row.origin === 'quick') continue;
    const key = `${row.origin}|${row.foodKey}`;
    const known = byFood.get(key);
    if (known) {
      known.uses += 1;
    } else {
      byFood.set(key, {
        origin: row.origin,
        foodKey: row.foodKey,
        name: row.name,
        brand: row.brand,
        groupCode: row.groupCode,
        quality: row.quality,
        basis: row.basis,
        energyKcal: row.energyKcal,
        amount: row.amount,
        uses: 1,
      });
    }
  }
  const recent = [...byFood.values()]; // insertion order is newest first
  const frequent = [...recent].sort((a, b) => b.uses - a.uses); // stable: ties stay by recency
  return { recent: recent.slice(0, options.limit), frequent: frequent.slice(0, options.limit) };
}

export function lastAmount(db: UserDb, ref: FoodRef): number | null {
  const row = db
    .select({ amount: diaryEntries.amount })
    .from(diaryEntries)
    .where(
      and(notDeleted, eq(diaryEntries.origin, ref.origin), eq(diaryEntries.foodKey, ref.foodKey)),
    )
    .orderBy(desc(diaryEntries.createdAt), desc(sql`rowid`))
    .get();
  return row?.amount ?? null;
}

// --- Day status ---

export function dayStatusQuery(db: UserDb, date: LocalDate) {
  return db
    .select()
    .from(dayStatus)
    .where(and(eq(dayStatus.date, date), isNull(dayStatus.deletedAt)))
    .limit(1);
}

export function isDayComplete(db: UserDb, date: LocalDate): boolean {
  return dayStatusQuery(db, date).get()?.complete ?? false;
}

export function setDayComplete(
  db: UserDb,
  env: RecordEnv,
  date: LocalDate,
  complete: boolean,
): void {
  db.insert(dayStatus)
    .values({ ...newRecord(env), date, complete })
    .onConflictDoUpdate({
      target: dayStatus.date,
      set: { complete, updatedAt: utcTimestamp(env.now()), deletedAt: null },
    })
    .run();
}

/** The days marked complete from one day to another, both included (adherence). */
export function completeDaysQuery(db: UserDb, from: LocalDate, to: LocalDate) {
  return db
    .select({ date: dayStatus.date })
    .from(dayStatus)
    .where(
      and(
        between(dayStatus.date, from, to),
        eq(dayStatus.complete, true),
        isNull(dayStatus.deletedAt),
      ),
    )
    .orderBy(asc(dayStatus.date));
}

export function completeDatesBetween(db: UserDb, from: LocalDate, to: LocalDate): LocalDate[] {
  return completeDaysQuery(db, from, to)
    .all()
    .map((row) => row.date);
}

// --- Favorites ---

export function favoritesQuery(db: UserDb) {
  return db
    .select()
    .from(favorites)
    .where(isNull(favorites.deletedAt))
    .orderBy(desc(favorites.updatedAt));
}

export function isFavorite(db: UserDb, ref: FoodRef): boolean {
  return (
    db
      .select({ id: favorites.id })
      .from(favorites)
      .where(
        and(
          eq(favorites.origin, ref.origin),
          eq(favorites.foodKey, ref.foodKey),
          isNull(favorites.deletedAt),
        ),
      )
      .get() !== undefined
  );
}

/** Marking again a removed favorite brings back its row (soft delete, unique per food). */
export function setFavorite(db: UserDb, env: RecordEnv, ref: FoodRef, on: boolean): void {
  const now = utcTimestamp(env.now());
  db.insert(favorites)
    .values({ ...newRecord(env), ...ref, deletedAt: on ? null : now })
    .onConflictDoUpdate({
      target: [favorites.origin, favorites.foodKey],
      set: { deletedAt: on ? null : now, updatedAt: now },
    })
    .run();
}

// --- Own foods ---

export function createCustomFood(db: UserDb, env: RecordEnv, data: CustomFoodData): string {
  const record = newRecord(env);
  db.insert(customFoods)
    .values({ ...record, ...data })
    .run();
  return record.id;
}

export function getCustomFood(db: UserDb, id: string): CustomFood | undefined {
  return db
    .select()
    .from(customFoods)
    .where(and(eq(customFoods.id, id), isNull(customFoods.deletedAt)))
    .get();
}

export function listCustomFoods(db: UserDb): CustomFood[] {
  return db
    .select()
    .from(customFoods)
    .where(isNull(customFoods.deletedAt))
    .orderBy(asc(customFoods.name))
    .all();
}

/** The own product with any of these forms of a barcode (barcodeCandidates), in that order. */
export function findCustomFoodByBarcode(db: UserDb, codes: string[]): CustomFood | undefined {
  if (codes.length === 0) return undefined;
  const rows = db
    .select()
    .from(customFoods)
    .where(and(inArray(customFoods.barcode, codes), isNull(customFoods.deletedAt)))
    .all();
  return codes.map((code) => rows.find((row) => row.barcode === code)).find(Boolean);
}
