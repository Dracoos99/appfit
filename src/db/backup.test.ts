import {
  backupCounts,
  BACKUP_FORMAT,
  deleteAllRows,
  exportBackup,
  parseBackup,
  restoreBackup,
  SCHEMA_VERSION,
  USER_TABLES,
} from './backup';
import { fillUserDb } from './testing/fill-user-db';
import { createTestUserDb, testEnv } from './testing/test-user-db';

const NOW = new Date(Date.UTC(2026, 9, 12, 15, 0, 0));

function filledDb() {
  const db = createTestUserDb();
  fillUserDb(db, testEnv());
  return db;
}

describe('backup', () => {
  it('fills every table in the round trip fixture', () => {
    const counts = backupCounts(exportBackup(filledDb(), NOW));
    for (const name of Object.keys(USER_TABLES)) {
      expect([name, counts[name]]).toEqual([name, expect.any(Number)]);
      expect(counts[name]).toBeGreaterThan(0);
    }
  });

  it('exports every row, also the soft deleted ones, with the schema version', () => {
    const backup = exportBackup(filledDb(), NOW);
    expect(backup.format).toBe(BACKUP_FORMAT);
    expect(backup.schemaVersion).toBe(SCHEMA_VERSION);
    expect(backup.exportedAt).toBe('2026-10-12T15:00:00.000Z');
    expect(backup.tables.diary_entries).toHaveLength(2);
    expect(backup.tables.diary_entries.some((row) => row.deleted_at !== null)).toBe(true);
    // The confirmation counts what the person sees: the deleted entry is not counted.
    expect(backupCounts(backup).diary_entries).toBe(1);
    // Column names as in SQLite.
    expect(backup.tables.weight_log[0]).toMatchObject({ date: '2026-10-11', weight_kg: 65.4 });
  });

  it('round trip: export, wipe, restore and get the same tables back', () => {
    const original = filledDb();
    const backup = exportBackup(original, NOW);
    const text = JSON.stringify(backup);

    // A clean install with other data that the restore must replace.
    const target = createTestUserDb();
    fillUserDb(target, testEnv(new Date(Date.UTC(2027, 0, 1))));

    const parsed = parseBackup(text);
    if (!parsed.ok) throw new Error(parsed.error);
    restoreBackup(target, parsed.backup);

    expect(exportBackup(target, NOW)).toEqual(backup);
  });

  it('restores nothing when a row does not fit, because it runs in one transaction', () => {
    const target = filledDb();
    const before = exportBackup(target, NOW);
    const backup = exportBackup(createTestUserDb(), NOW);
    // Two rows with the same id: the second insert fails.
    const row = before.tables.weight_log[0];
    backup.tables.weight_log = [row, row];

    expect(() => restoreBackup(target, backup)).toThrow();
    expect(exportBackup(target, NOW)).toEqual(before);
  });

  it('rejects a file that is not JSON or not a backup', () => {
    expect(parseBackup('hola')).toEqual({ ok: false, error: 'not_json' });
    expect(parseBackup('{"format":"otra-cosa"}')).toEqual({ ok: false, error: 'not_backup' });
  });

  it('rejects a backup of another schema version', () => {
    const backup = { ...exportBackup(filledDb(), NOW), schemaVersion: SCHEMA_VERSION - 1 };
    expect(parseBackup(JSON.stringify(backup))).toEqual({ ok: false, error: 'other_version' });
  });

  it('rejects rows that do not match the columns', () => {
    const backup = exportBackup(filledDb(), NOW);
    const bad = (change: (b: typeof backup) => void) => {
      const copy = JSON.parse(JSON.stringify(backup));
      change(copy);
      return parseBackup(JSON.stringify(copy));
    };
    expect(bad((b) => (b.tables.weight_log[0].weight_kg = '65'))).toMatchObject({
      error: 'invalid',
    });
    expect(bad((b) => (b.tables.diary_entries[0].meal = 'brunch'))).toMatchObject({
      error: 'invalid',
    });
    expect(bad((b) => (b.tables.profile[0].sex = null))).toMatchObject({ error: 'invalid' });
    expect(bad((b) => (b.tables.goals[0].extra = 1))).toMatchObject({ error: 'invalid' });
    expect(bad((b) => delete b.tables.favorites)).toMatchObject({ error: 'invalid' });
  });
});

describe('deleteAllRows', () => {
  it('deletes with a WHERE clause, so SQLite reports every row to the live queries', () => {
    const db = createTestUserDb();
    const query = deleteAllRows(db, USER_TABLES.water_log).toSQL();
    expect(query.sql.toLowerCase()).toContain('where');
  });
});

describe('restore labels', () => {
  it('has a label in es-PE.json for every table of user.db', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const restore = require('@/i18n/es-PE.json').restore as Record<string, string>;
    const missing = Object.keys(USER_TABLES).filter((name) => !restore[`table_${name}`]);
    expect(missing).toEqual([]);
  });
});
