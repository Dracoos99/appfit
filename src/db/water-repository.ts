import { and, eq, isNull, sum } from 'drizzle-orm';

import type { LocalDate } from '@/calc/types';

import { waterLog } from './schema';
import { utcTimestamp } from './time';
import { newRecord, type RecordEnv, type UserDb } from './user-repository';

/** Logs a drink and returns its id, for «Deshacer». */
export function addWater(db: UserDb, env: RecordEnv, date: LocalDate, amountMl: number): string {
  const record = newRecord(env);
  db.insert(waterLog)
    .values({ ...record, date, amountMl })
    .run();
  return record.id;
}

export function removeWater(db: UserDb, env: RecordEnv, id: string): void {
  const now = utcTimestamp(env.now());
  db.update(waterLog).set({ deletedAt: now, updatedAt: now }).where(eq(waterLog.id, id)).run();
}

/** Milliliters of a day; reusable with useLiveQuery. */
export function dayWaterQuery(db: UserDb, date: LocalDate) {
  return db
    .select({ total: sum(waterLog.amountMl) })
    .from(waterLog)
    .where(and(eq(waterLog.date, date), isNull(waterLog.deletedAt)));
}

export function dayWater(db: UserDb, date: LocalDate): number {
  return Number(dayWaterQuery(db, date).get()?.total ?? 0);
}
