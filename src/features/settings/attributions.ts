import type { SQLiteDatabase } from 'expo-sqlite';

// "Acerca de" shows the attributions the pipeline writes in the meta table of each file
// (docs/02 §7), so the text always matches the data that ships with the app.

export const TPCA_URL = 'https://tablasperuanas.ins.gob.pe';
export const OFF_URL = 'https://world.openfoodfacts.org';
export const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1-0/';

export type Attributions = {
  tpca: { text: string | null; url: string };
  off: { text: string | null; license: string | null; snapshot: string | null };
};

async function meta(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', [
    key,
  ]);
  return row?.value ?? null;
}

export async function readAttributions(
  catalog: SQLiteDatabase,
  off: SQLiteDatabase,
): Promise<Attributions> {
  const [tpcaText, sources, offText, license, snapshot] = await Promise.all([
    meta(catalog, 'attribution'),
    meta(catalog, 'sources'),
    meta(off, 'attribution'),
    meta(off, 'license'),
    meta(off, 'off_snapshot'),
  ]);
  const tpcaSource = sources
    ? (JSON.parse(sources) as { source: string; url?: string }[]).find((s) => s.source === 'tpca')
    : undefined;
  return {
    tpca: { text: tpcaText, url: tpcaSource?.url ?? TPCA_URL },
    off: { text: offText, license, snapshot },
  };
}
