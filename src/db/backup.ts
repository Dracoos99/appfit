import { getTableColumns, getTableName, is, sql } from 'drizzle-orm';
import { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { z } from 'zod';

import journal from './migrations/meta/_journal.json';
import * as schema from './schema';
import { utcTimestamp } from './time';
import type { UserDb } from './user-repository';

// Backup and restore of user.db (docs/04, phase 5). The file has every row of every table,
// soft deleted ones included, with the column names of SQLite. It is checked with zod
// schemas generated from the Drizzle columns, so a new column or table is covered without
// touching this file, and restored in one transaction: all or nothing.

export const BACKUP_FORMAT = 'appfit-backup';
/** The number of migrations: a backup is restored only into the same schema. */
export const SCHEMA_VERSION = journal.entries.length;

type Row = Record<string, unknown>;
export type Backup = {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  /** SQL table name → rows with SQL column names. */
  tables: Record<string, Row[]>;
};

/** Every table of user.db, by its SQL name. */
export const USER_TABLES: Record<string, SQLiteTable> = Object.fromEntries(
  (Object.values(schema) as unknown[])
    .filter((value): value is SQLiteTable => is(value, SQLiteTable))
    .map((table) => [getTableName(table), table]),
);

/** zod schema of one row, from the Drizzle columns: type, enum and NOT NULL. */
function rowSchema(table: SQLiteTable) {
  const shape: Record<string, z.ZodType> = {};
  for (const column of Object.values(getTableColumns(table))) {
    const enumValues = (column as { enumValues?: string[] }).enumValues;
    let type: z.ZodType =
      column.dataType === 'boolean'
        ? z.boolean()
        : column.dataType === 'number'
          ? z.number()
          : enumValues && enumValues.length > 0
            ? z.enum(enumValues as [string, ...string[]])
            : z.string();
    if (!column.notNull) type = type.nullable();
    shape[column.name] = type;
  }
  return z.strictObject(shape);
}

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int(),
  exportedAt: z.string(),
  tables: z.strictObject(
    Object.fromEntries(
      Object.entries(USER_TABLES).map(([name, table]) => [name, z.array(rowSchema(table))]),
    ),
  ),
});

/** JS property → SQL column name, per table. */
function columnNames(table: SQLiteTable): [string, string][] {
  return Object.entries(getTableColumns(table)).map(([key, column]) => [key, column.name]);
}

export function exportBackup(db: UserDb, now: Date): Backup {
  const tables: Record<string, Row[]> = {};
  for (const [name, table] of Object.entries(USER_TABLES)) {
    const names = columnNames(table);
    tables[name] = (db.select().from(table).all() as Row[]).map((row) =>
      Object.fromEntries(names.map(([key, column]) => [column, row[key]])),
    );
  }
  return {
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: utcTimestamp(now),
    tables,
  };
}

export type ParsedBackup =
  | { ok: true; backup: Backup }
  | { ok: false; error: 'not_json' | 'not_backup' | 'other_version' | 'invalid' };

export function parseBackup(text: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not_json' };
  }
  const header = z
    .object({ format: z.literal(BACKUP_FORMAT), schemaVersion: z.number() })
    .safeParse(data);
  if (!header.success) return { ok: false, error: 'not_backup' };
  if (header.data.schemaVersion !== SCHEMA_VERSION) return { ok: false, error: 'other_version' };
  const parsed = backupSchema.safeParse(data);
  return parsed.success
    ? { ok: true, backup: parsed.data as Backup }
    : { ok: false, error: 'invalid' };
}

/** Rows per table that were not deleted, for the confirmation screen. */
export function backupCounts(backup: Backup): Record<string, number> {
  return Object.fromEntries(
    Object.entries(backup.tables).map(([name, rows]) => [
      name,
      rows.filter((row) => row.deleted_at === null).length,
    ]),
  );
}

/**
 * Deletes every row of a table. Without a WHERE clause SQLite truncates the table, which
 * skips the update hook that expo-sqlite uses to tell useLiveQuery about changes: a screen
 * reading a table that the backup brings empty would keep showing the old rows.
 */
export function deleteAllRows(db: Pick<UserDb, 'delete'>, table: SQLiteTable) {
  return db.delete(table).where(sql`1 = 1`);
}

// SQLite allows 32,766 bound values per statement; the widest table has fewer than 40 columns.
const CHUNK = 500;

/** Replaces every table with the backup's rows, in one transaction. Validate it first. */
export function restoreBackup(db: UserDb, backup: Backup): void {
  db.transaction((tx) => {
    for (const [name, table] of Object.entries(USER_TABLES)) {
      const names = columnNames(table);
      const rows = (backup.tables[name] ?? []).map((row) =>
        Object.fromEntries(names.map(([key, column]) => [key, row[column]])),
      );
      deleteAllRows(tx, table).run();
      for (let i = 0; i < rows.length; i += CHUNK) {
        tx.insert(table)
          .values(rows.slice(i, i + CHUNK) as never)
          .run();
      }
    }
  });
}
