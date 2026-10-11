import type { SQLiteDatabase } from 'expo-sqlite';

export type CatalogFood = {
  /** Stable identity: source + source_id (the numeric id changes when the catalog is rebuilt). */
  key: string;
  source: string;
  sourceId: string;
  name: string;
  groupCode: string | null;
  basis: '100g' | '100ml';
  /** kcal per 100 g or 100 ml as declared by the source; null means "sin dato". */
  energyKcal: number | null;
};

type CatalogRow = {
  source: string;
  source_id: string;
  name: string;
  group_code: string | null;
  basis: '100g' | '100ml';
  energy_kcal: number | null;
};

// Same query as data-pipeline/src/pipeline/catalog_db.py, which tests it against the
// real catalog.
const SEARCH_SQL = `
SELECT f.source, f.source_id, f.name, f.group_code, f.basis, f.energy_kcal
FROM foods_fts
JOIN foods f ON f.id = foods_fts.rowid
WHERE foods_fts MATCH ?
ORDER BY rank
LIMIT 50
`;

/** ftsQuery must come from toFtsQuery(), never straight from the text field. */
export async function searchCatalog(
  db: SQLiteDatabase,
  ftsQuery: string,
  now: () => number = () => performance.now(),
): Promise<CatalogFood[]> {
  const started = now();
  const rows = await db.getAllAsync<CatalogRow>(SEARCH_SQL, [ftsQuery]);
  if (__DEV__) {
    const elapsed = (now() - started).toFixed(1);
    console.log(`[search] ${ftsQuery} → ${rows.length} resultados en ${elapsed} ms`);
  }
  return rows.map((row) => ({
    key: `${row.source}:${row.source_id}`,
    source: row.source,
    sourceId: row.source_id,
    name: row.name,
    groupCode: row.group_code,
    basis: row.basis,
    energyKcal: row.energy_kcal,
  }));
}
