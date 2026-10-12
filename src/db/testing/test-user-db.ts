import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '../schema';
import type { RecordEnv, UserDb } from '../user-repository';

/**
 * An in-memory user.db for Jest, with the same migrations as the app. better-sqlite3 is
 * synchronous like the expo-sqlite driver, so repositories run the same code in both.
 */
export function createTestUserDb(): UserDb {
  const db = drizzle(new Database(':memory:'), { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '..', 'migrations') });
  return db;
}

/** Deterministic ids and a clock that moves one second per call. */
export function testEnv(start = new Date(Date.UTC(2026, 9, 11, 15, 0, 0))): RecordEnv {
  let ticks = 0;
  let ids = 0;
  return {
    now: () => new Date(start.getTime() + 1000 * ticks++),
    newId: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`,
  };
}
