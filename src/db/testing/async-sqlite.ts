import Database from 'better-sqlite3';
import type { SQLiteDatabase } from 'expo-sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * The part of expo-sqlite's async API that the catalog and off.db repositories use, over
 * better-sqlite3, so Jest can run them against a real copy of the bundled files.
 */
export function asyncSqlite(db: Database.Database): SQLiteDatabase {
  const args = (params: unknown) =>
    Array.isArray(params) ? params : params === undefined ? [] : [params];
  return {
    getAllAsync: async (sql: string, params?: unknown) => db.prepare(sql).all(...args(params)),
    getFirstAsync: async (sql: string, params?: unknown) =>
      db.prepare(sql).get(...args(params)) ?? null,
  } as unknown as SQLiteDatabase;
}

/** A writable temporary copy of a file of assets/db/, so a test can change it. */
export function copyOfBundledDb(name: 'catalog.db' | 'off.db'): Database.Database {
  const source = path.join(__dirname, '..', '..', '..', 'assets', 'db', name);
  const target = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'appfit-')), name);
  fs.copyFileSync(source, target);
  return new Database(target);
}
