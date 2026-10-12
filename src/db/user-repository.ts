import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import { DEFAULT_WATER_GOAL_ML } from '@/calc/constants';
import type { LocalDate } from '@/calc/types';
import { DEFAULT_REMINDERS, type Reminders } from '@/features/settings/reminders';

import * as schema from './schema';
import { goals, profile, settings, weightLog } from './schema';
import { utcTimestamp } from './time';

/** user.db through Drizzle. Synchronous, like the expo-sqlite driver (and better-sqlite3 in tests). */
export type UserDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

/** Where ids and timestamps come from, so tests can control them. */
export type RecordEnv = { now: () => Date; newId: () => string };

type SyncColumns = 'id' | 'createdAt' | 'updatedAt' | 'deletedAt';
export type Profile = typeof profile.$inferSelect;
export type ProfileData = Omit<typeof profile.$inferInsert, SyncColumns>;
export type WeightEntry = typeof weightLog.$inferSelect;
export type Goal = typeof goals.$inferSelect;
export type GoalData = Omit<typeof goals.$inferInsert, SyncColumns>;

export type Appearance = 'automatic' | 'light' | 'dark';
const SETTING_DEFAULTS = {
  appearance: 'automatic' as Appearance,
  water_goal_ml: DEFAULT_WATER_GOAL_ML,
  /** Phase 5: by meal and for the weight, { on, time: 'HH:MM' }; all off by default. */
  reminders: DEFAULT_REMINDERS as Reminders,
  /** Phase 7: the day the person rejected an adaptive proposal; none for a week after. */
  adaptive_rejected_on: null as LocalDate | null,
};
export type SettingKey = keyof typeof SETTING_DEFAULTS;

/** id, created_at, updated_at and deleted_at of a new row. */
export function newRecord(env: RecordEnv) {
  const now = utcTimestamp(env.now());
  return { id: env.newId(), createdAt: now, updatedAt: now, deletedAt: null };
}

// Newest first; rowid breaks a tie between rows saved in the same millisecond.
const newestFirst = (table: typeof goals | typeof profile) => [
  desc(table.createdAt),
  desc(sql`rowid`),
];

// Queries without .get()/.all(), so screens can also watch them with useLiveQuery.

export function profileQuery(db: UserDb) {
  return db
    .select()
    .from(profile)
    .where(isNull(profile.deletedAt))
    .orderBy(...newestFirst(profile))
    .limit(1);
}

export function latestWeightQuery(db: UserDb) {
  return db
    .select()
    .from(weightLog)
    .where(isNull(weightLog.deletedAt))
    .orderBy(desc(weightLog.date), desc(weightLog.createdAt), desc(sql`rowid`))
    .limit(1);
}

/** Newest first: the first row is the current goal, the rest is the history. */
export function goalsQuery(db: UserDb) {
  return db
    .select()
    .from(goals)
    .where(isNull(goals.deletedAt))
    .orderBy(...newestFirst(goals));
}

export function getProfile(db: UserDb): Profile | undefined {
  return profileQuery(db).get();
}

export function getLatestWeight(db: UserDb): WeightEntry | undefined {
  return latestWeightQuery(db).get();
}

export function getCurrentGoal(db: UserDb): Goal | undefined {
  return goalsQuery(db).limit(1).get();
}

export function listGoals(db: UserDb): Goal[] {
  return goalsQuery(db).all();
}

/** The end of the onboarding, in one transaction: profile, first weight and first goal. */
export function saveOnboarding(
  db: UserDb,
  env: RecordEnv,
  data: { profile: ProfileData; weight: { date: LocalDate; weightKg: number }; goal: GoalData },
): void {
  db.transaction((tx) => {
    tx.insert(profile)
      .values({ ...newRecord(env), ...data.profile })
      .run();
    tx.insert(weightLog)
      .values({ ...newRecord(env), ...data.weight })
      .run();
    tx.insert(goals)
      .values({ ...newRecord(env), ...data.goal })
      .run();
  });
}

export function updateProfile(db: UserDb, env: RecordEnv, data: ProfileData): void {
  const current = getProfile(db);
  if (current === undefined) {
    throw new Error('There is no profile to update');
  }
  db.update(profile)
    .set({ ...data, updatedAt: utcTimestamp(env.now()) })
    .where(eq(profile.id, current.id))
    .run();
}

/** Logs a weighing and returns its id. */
export function addWeight(
  db: UserDb,
  env: RecordEnv,
  entry: { date: LocalDate; weightKg: number },
): string {
  const record = newRecord(env);
  db.insert(weightLog)
    .values({ ...record, ...entry })
    .run();
  return record.id;
}

/** Every weighing, newest first; reusable with useLiveQuery. */
export function weightsQuery(db: UserDb) {
  return db
    .select()
    .from(weightLog)
    .where(isNull(weightLog.deletedAt))
    .orderBy(desc(weightLog.date), desc(weightLog.createdAt), desc(sql`rowid`));
}

export function listWeights(db: UserDb): WeightEntry[] {
  return weightsQuery(db).all();
}

/**
 * Soft delete: the weighing can come back with restoreWeight ("Deshacer"). The only weighing
 * left is never removed, because the profile, the goal and the macros need a current weight.
 * Returns whether it was removed.
 */
export function removeWeight(db: UserDb, env: RecordEnv, id: string): boolean {
  if (listWeights(db).length <= 1) return false;
  const now = utcTimestamp(env.now());
  db.update(weightLog).set({ deletedAt: now, updatedAt: now }).where(eq(weightLog.id, id)).run();
  return true;
}

export function restoreWeight(db: UserDb, env: RecordEnv, id: string): void {
  db.update(weightLog)
    .set({ deletedAt: null, updatedAt: utcTimestamp(env.now()) })
    .where(eq(weightLog.id, id))
    .run();
}

/** A new goal is a new row: the history keeps every previous goal. */
export function addGoal(db: UserDb, env: RecordEnv, goal: GoalData): string {
  const record = newRecord(env);
  db.insert(goals)
    .values({ ...record, ...goal })
    .run();
  return record.id;
}

/**
 * Soft delete of a goal just added («Deshacer» after accepting an adaptive proposal): the
 * previous goal is the current one again.
 */
export function removeGoal(db: UserDb, env: RecordEnv, id: string): void {
  const now = utcTimestamp(env.now());
  db.update(goals).set({ deletedAt: now, updatedAt: now }).where(eq(goals.id, id)).run();
}

/** One setting's row, to watch it with useLiveQuery; read the value with settingValue. */
export function settingQuery(db: UserDb, key: SettingKey) {
  return db
    .select({ value: settings.value })
    .from(settings)
    .where(and(eq(settings.key, key), isNull(settings.deletedAt)))
    .limit(1);
}

/** The value of a row from settingQuery, or the default when there is none. */
export function settingValue<K extends SettingKey>(
  key: K,
  row: { value: string } | undefined,
): (typeof SETTING_DEFAULTS)[K] {
  return row === undefined ? SETTING_DEFAULTS[key] : JSON.parse(row.value);
}

export function getSetting<K extends SettingKey>(db: UserDb, key: K): (typeof SETTING_DEFAULTS)[K] {
  return settingValue(key, settingQuery(db, key).get());
}

export function setSetting<K extends SettingKey>(
  db: UserDb,
  env: RecordEnv,
  key: K,
  value: (typeof SETTING_DEFAULTS)[K],
): void {
  const now = utcTimestamp(env.now());
  db.insert(settings)
    .values({ ...newRecord(env), key, value: JSON.stringify(value) })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: JSON.stringify(value), updatedAt: now, deletedAt: null },
    })
    .run();
}
