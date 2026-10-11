"""Build assets/db/search-demo.db, the database behind the phase 0 search screen.

It only proves that FTS5 search ignores accents and matches prefixes on the phone.
The 20 names are examples chosen to cover accents, the letter ñ and shared prefixes.
They carry no nutritional values. Phase 1 deletes this file and its script.

Usage: uv run --directory data-pipeline python -m pipeline.build_search_demo
"""

import shutil
import sqlite3
from contextlib import closing
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = PIPELINE_DIR.parent
OUT_PATH = PIPELINE_DIR / "out" / "search-demo.db"
ASSET_PATH = REPO_ROOT / "assets" / "db" / "search-demo.db"

FOODS: list[tuple[str, str]] = [
    ("Ají amarillo", "Verduras"),
    ("Ají panca", "Verduras"),
    ("Ají limo", "Verduras"),
    ("Rocoto", "Verduras"),
    ("Plátano de seda", "Frutas"),
    ("Plátano bellaco", "Frutas"),
    ("Piña", "Frutas"),
    ("Lúcuma", "Frutas"),
    ("Chirimoya", "Frutas"),
    ("Maracuyá", "Frutas"),
    ("Papa amarilla", "Tubérculos"),
    ("Camote", "Tubérculos"),
    ("Yuca", "Tubérculos"),
    ("Olluco", "Tubérculos"),
    ("Choclo", "Cereales"),
    ("Quinua", "Cereales"),
    ("Cañihua", "Cereales"),
    ("Maíz morado", "Cereales"),
    ("Frijol canario", "Leguminosas"),
    ("Pallar", "Leguminosas"),
]

# remove_diacritics 2 folds every accent, so "aji" matches "ají". Side effect: "ñ"
# is folded to "n" as well (see docs/02-datos-alimentos.md, section 9).
SCHEMA = """
CREATE TABLE foods (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  group_name TEXT NOT NULL
);
CREATE VIRTUAL TABLE foods_fts USING fts5(
  name,
  content='foods',
  content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);
"""

# Same query as src/features/foods/search-demo-repository.ts.
SEARCH_SQL = """
SELECT f.id, f.name, f.group_name
FROM foods_fts
JOIN foods f ON f.id = foods_fts.rowid
WHERE foods_fts MATCH ?
ORDER BY rank
LIMIT 50
"""

# Acceptance checks of phase 0, run on every build before copying to assets/db/.
EXPECTED_SEARCHES: dict[str, list[str]] = {
    '"aji"*': ["Ají amarillo", "Ají limo", "Ají panca"],
    '"platano"*': ["Plátano bellaco", "Plátano de seda"],
}


def build_database(path: Path) -> None:
    """Write a fresh database at path, replacing any previous file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.unlink(missing_ok=True)
    with closing(sqlite3.connect(path)) as conn:
        conn.executescript(SCHEMA)
        conn.executemany("INSERT INTO foods (name, group_name) VALUES (?, ?)", FOODS)
        conn.execute("INSERT INTO foods_fts(foods_fts) VALUES ('rebuild')")
        conn.commit()


def search(conn: sqlite3.Connection, fts_query: str) -> list[str]:
    return [name for _id, name, _group in conn.execute(SEARCH_SQL, (fts_query,))]


def validate(path: Path) -> None:
    """Raise ValueError if the database at path is not the expected demo.

    The checks run on an in-memory copy, so the file is never written.
    """
    with (
        closing(sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)) as source,
        closing(sqlite3.connect(":memory:")) as conn,
    ):
        source.backup(conn)

        count = conn.execute("SELECT count(*) FROM foods").fetchone()[0]
        if count != len(FOODS):
            raise ValueError(f"Expected {len(FOODS)} foods, found {count}")

        try:
            # rank = 1 also compares the index against the foods table.
            conn.execute("INSERT INTO foods_fts(foods_fts, rank) VALUES ('integrity-check', 1)")
        except sqlite3.DatabaseError as error:
            raise ValueError(f"FTS5 integrity check failed: {error}") from error

        for fts_query, expected in EXPECTED_SEARCHES.items():
            found = sorted(search(conn, fts_query))
            if found != expected:
                raise ValueError(f"Search {fts_query} returned {found}, expected {expected}")


def main() -> None:
    build_database(OUT_PATH)
    validate(OUT_PATH)
    ASSET_PATH.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(OUT_PATH, ASSET_PATH)
    print(f"Built and validated {len(FOODS)} foods -> {ASSET_PATH.relative_to(REPO_ROOT).as_posix()}")


if __name__ == "__main__":
    main()
