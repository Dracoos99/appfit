import type { SQLiteDatabase } from 'expo-sqlite';

export type SearchDemoFood = {
  id: number;
  name: string;
  groupName: string;
};

type SearchDemoRow = {
  id: number;
  name: string;
  group_name: string;
};

// Same query as data-pipeline/src/pipeline/build_search_demo.py, which tests it against
// the real index.
const SEARCH_SQL = `
SELECT f.id, f.name, f.group_name
FROM foods_fts
JOIN foods f ON f.id = foods_fts.rowid
WHERE foods_fts MATCH ?
ORDER BY rank
LIMIT 50
`;

/** ftsQuery must come from toFtsQuery(), never straight from the text field. */
export async function searchDemoFoods(
  db: SQLiteDatabase,
  ftsQuery: string,
): Promise<SearchDemoFood[]> {
  const rows = await db.getAllAsync<SearchDemoRow>(SEARCH_SQL, [ftsQuery]);
  return rows.map((row) => ({ id: row.id, name: row.name, groupName: row.group_name }));
}
