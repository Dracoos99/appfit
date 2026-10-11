import { importDatabaseFromAssetAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

/** A read-only database that ships inside the app (assets/db/) and is copied to the phone. */
export type BundledDatabase = {
  /** File name in the app's SQLite directory. */
  name: string;
  /** Asset module from require('…/catalog.db'). */
  assetId: number;
  /** Version of the bundled file, from assets/db/manifest.json. */
  version: string;
  /** Key of that version in the file's meta table. */
  versionKey: string;
};

/**
 * expo-sqlite only copies an asset when the file is missing, so a new catalog in a new APK
 * would never replace the old copy. The app compares versions itself (docs/02 §8).
 */
export function needsCopy(installedVersion: string | null, bundledVersion: string): boolean {
  return installedVersion !== bundledVersion;
}

async function readInstalledVersion(bundle: BundledDatabase): Promise<string | null> {
  // Opening a missing file creates it empty; it then has no meta table.
  const db = await openDatabaseAsync(bundle.name);
  try {
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', [
      bundle.versionKey,
    ]);
    return row?.value ?? null;
  } catch {
    return null;
  } finally {
    await db.closeAsync();
  }
}

export async function openBundledDatabase(bundle: BundledDatabase): Promise<SQLiteDatabase> {
  const installed = await readInstalledVersion(bundle);
  if (needsCopy(installed, bundle.version)) {
    await importDatabaseFromAssetAsync(bundle.name, {
      assetId: bundle.assetId,
      forceOverwrite: true,
    });
  }
  const db = await openDatabaseAsync(bundle.name);
  // expo-sqlite has no read-only open mode; only the pipeline writes these files.
  await db.execAsync('PRAGMA query_only = ON');
  return db;
}
