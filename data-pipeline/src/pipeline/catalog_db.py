"""Write catalog.db and off.db (docs/02-datos-alimentos.md §8).

Both files are rebuilt from scratch with rows in a fixed order and no
timestamps, so the same data always gives the same file. Their version is a
hash of the content: the app copies a bundled file again only when it changes.
"""

import hashlib
import json
import sqlite3
from contextlib import closing
from dataclasses import asdict
from pathlib import Path

from pipeline.curated import Alias, CookingFactor, Serving
from pipeline.parse_tpca import NUTRIENT_UNITS
from pipeline.records import NUTRITION_COLUMNS, Food, Product

# catalog.db 2 (phase 6): food_cooking_factors.
SCHEMA_VERSION = "2"
# off.db 2 (phase 4): needs_preparation.
OFF_SCHEMA_VERSION = "2"
TOKENIZE = "unicode61 remove_diacritics 2"  # "aji" finds "ají"; "ñ" folds to "n"

CATALOG_SCHEMA = f"""
CREATE TABLE foods (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,
  source_id TEXT NOT NULL,
  source_version TEXT,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  group_code TEXT,
  brand TEXT,
  barcode TEXT,
  basis TEXT NOT NULL,
  energy_kcal REAL,
  protein_g REAL,
  fat_g REAL,
  carbs_total_g REAL,
  carbs_avail_g REAL,
  fiber_g REAL,
  sugars_g REAL,
  sat_fat_g REAL,
  sodium_mg REAL,
  energy_kcal_min REAL,
  energy_kcal_max REAL,
  quality TEXT NOT NULL,
  related_source_id TEXT,
  provenance TEXT,
  UNIQUE (source, source_id)
);
CREATE INDEX foods_barcode ON foods (barcode);
CREATE TABLE food_servings (
  id INTEGER PRIMARY KEY,
  food_id INTEGER NOT NULL REFERENCES foods (id),
  label TEXT NOT NULL,
  grams REAL NOT NULL,
  source TEXT NOT NULL,
  is_default INTEGER NOT NULL
);
CREATE TABLE food_aliases (
  food_id INTEGER NOT NULL REFERENCES foods (id),
  alias TEXT NOT NULL
);
CREATE TABLE food_recipe_items (
  food_id INTEGER NOT NULL REFERENCES foods (id),
  ingredient_source_id TEXT NOT NULL,
  grams_raw REAL NOT NULL
);
CREATE TABLE food_cooking_factors (
  food_id INTEGER NOT NULL REFERENCES foods (id),
  method TEXT NOT NULL,
  cooked_to_raw_factor REAL NOT NULL,
  source TEXT NOT NULL,
  PRIMARY KEY (food_id, method)
);
CREATE TABLE food_nutrients (
  food_id INTEGER NOT NULL REFERENCES foods (id),
  nutrient_code TEXT NOT NULL,
  value REAL NOT NULL,
  PRIMARY KEY (food_id, nutrient_code)
);
CREATE VIRTUAL TABLE foods_fts USING fts5(name, aliases, brand, tokenize='{TOKENIZE}');
INSERT INTO foods_fts (foods_fts, rank) VALUES ('rank', 'bm25(10.0, 5.0, 1.0)');
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""

OFF_SCHEMA = f"""
CREATE TABLE products (
  barcode TEXT PRIMARY KEY,
  name TEXT,
  brand TEXT,
  basis TEXT NOT NULL,
  needs_preparation INTEGER NOT NULL DEFAULT 0,
  energy_kcal REAL,
  protein_g REAL,
  fat_g REAL,
  carbs_total_g REAL,
  carbs_avail_g REAL,
  fiber_g REAL,
  sugars_g REAL,
  sat_fat_g REAL,
  sodium_mg REAL,
  completeness REAL,
  last_modified TEXT
);
CREATE VIRTUAL TABLE products_fts USING fts5(name, brand, tokenize='{TOKENIZE}');
INSERT INTO products_fts (products_fts, rank) VALUES ('rank', 'bm25(10.0, 1.0)');
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""

# Same query as src/features/foods/catalog-repository.ts.
SEARCH_SQL = """
SELECT f.source, f.source_id, f.name, f.brand, f.group_code, f.quality, f.basis, f.energy_kcal,
       f.related_source_id
FROM foods_fts
JOIN foods f ON f.id = foods_fts.rowid
WHERE foods_fts MATCH ?
ORDER BY rank
LIMIT 50
"""

TPCA_ATTRIBUTION = (
    "Tablas Peruanas de Composición de Alimentos, 11.ª edición digital (marzo de 2025). "
    "María Mercedes Reyes García, Victor Iván Gómez Sánchez Prieto y Cecilia Mirtha "
    "Espinoza Barrientos. Lima: Ministerio de Salud, Instituto Nacional de Salud. "
    "ISBN 978-612-310-178-7. Se autoriza su reproducción total o parcial, siempre y cuando "
    "se cite la fuente."
)
OFF_ATTRIBUTION = (
    "Contiene datos de Open Food Facts (https://world.openfoodfacts.org), disponibles bajo "
    "la Open Database License (https://opendatacommons.org/licenses/odbl/1-0/)."
)
OFF_CARBS_NOTE = (
    "carbs_total_g es el valor de carbohidratos declarado en la etiqueta. Las etiquetas "
    "peruanas declaran los totales; en productos con etiqueta europea son los disponibles."
)


def _version(content: object) -> str:
    canonical = json.dumps(content, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:12]


def _fresh(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.unlink(missing_ok=True)
    return sqlite3.connect(path)


def write_catalog(
    path: Path,
    foods: list[Food],
    aliases: list[Alias],
    servings: list[Serving],
    recipe_items: list[tuple[str, str, float]] = (),
    cooking_factors: list[CookingFactor] = (),
) -> str:
    version = _version(
        {
            "schema": SCHEMA_VERSION,
            "foods": [asdict(food) for food in foods],
            "aliases": [asdict(alias) for alias in aliases],
            "servings": [asdict(serving) for serving in servings],
            "recipe_items": [list(item) for item in recipe_items],
            "cooking_factors": [asdict(factor) for factor in cooking_factors],
        }
    )
    ids = {food.source_id: index for index, food in enumerate(foods, start=1)}
    aliases_by_food: dict[str, list[str]] = {}
    for alias in aliases:
        aliases_by_food.setdefault(alias.source_id, []).append(alias.alias)

    columns = (
        ["id", "source", "source_id", "source_version", "kind", "name", "group_code", "brand"]
        + ["barcode", "basis", *NUTRITION_COLUMNS, "energy_kcal_min", "energy_kcal_max"]
        + ["quality", "related_source_id", "provenance"]
    )
    insert_food = (
        f"INSERT INTO foods ({', '.join(columns)}) VALUES ({', '.join('?' * len(columns))})"
    )

    with closing(_fresh(path)) as conn:
        conn.executescript(CATALOG_SCHEMA)
        for food in foods:
            row = asdict(food) | {"id": ids[food.source_id]}
            if food.provenance is not None:
                row["provenance"] = json.dumps(food.provenance, sort_keys=True, ensure_ascii=False)
            conn.execute(insert_food, [row[column] for column in columns])
            conn.executemany(
                "INSERT INTO food_nutrients (food_id, nutrient_code, value) VALUES (?, ?, ?)",
                [
                    (ids[food.source_id], code, value)
                    for code, value in sorted(food.nutrients.items())
                    if value is not None
                ],
            )
            # A recipe variant is reached from its base recipe's detail, not from the search.
            if (food.provenance or {}).get("variant_of"):
                continue
            conn.execute(
                "INSERT INTO foods_fts (rowid, name, aliases, brand) VALUES (?, ?, ?, ?)",
                (
                    ids[food.source_id],
                    food.name,
                    " ".join(aliases_by_food.get(food.source_id, [])),
                    food.brand or "",
                ),
            )
        conn.executemany(
            "INSERT INTO food_aliases (food_id, alias) VALUES (?, ?)",
            [(ids[alias.source_id], alias.alias) for alias in aliases],
        )
        conn.executemany(
            "INSERT INTO food_servings (food_id, label, grams, source, is_default) "
            "VALUES (?, ?, ?, ?, ?)",
            [(ids[s.source_id], s.label, s.grams, s.source, int(s.is_default)) for s in servings],
        )
        conn.executemany(
            "INSERT INTO food_recipe_items (food_id, ingredient_source_id, grams_raw) VALUES (?, ?, ?)",
            [(ids[dish_id], ingredient, grams) for dish_id, ingredient, grams in recipe_items],
        )
        conn.executemany(
            "INSERT INTO food_cooking_factors (food_id, method, cooked_to_raw_factor, source) "
            "VALUES (?, ?, ?, ?)",
            [(ids[f.source_id], f.method, f.cooked_to_raw_factor, f.source) for f in cooking_factors],
        )
        units = {code: unit for code, unit in NUTRIENT_UNITS.items() if code not in NUTRITION_COLUMNS}
        meta = {
            "catalog_version": version,
            "schema_version": SCHEMA_VERSION,
            "attribution": TPCA_ATTRIBUTION,
            "sources": json.dumps(
                [{"source": "tpca", "edition": "TPCA 11.ª ed. 2025",
                  "url": "https://tablasperuanas.ins.gob.pe"}],
                ensure_ascii=False,
            ),  # fmt: skip
            "nutrient_units": json.dumps(units, sort_keys=True, ensure_ascii=False),
        }
        conn.executemany("INSERT INTO meta (key, value) VALUES (?, ?)", sorted(meta.items()))
        conn.commit()
    return version


def write_off(path: Path, products: list[Product]) -> str:
    version = _version({"schema": OFF_SCHEMA_VERSION, "products": [asdict(p) for p in products]})
    columns = ["barcode", "name", "brand", "basis", "needs_preparation", *NUTRITION_COLUMNS]
    columns += ["completeness", "last_modified"]
    insert = (
        f"INSERT INTO products (rowid, {', '.join(columns)}) "
        f"VALUES (?, {', '.join('?' * len(columns))})"
    )
    snapshots = [p.last_modified for p in products if p.last_modified is not None]

    with closing(_fresh(path)) as conn:
        conn.executescript(OFF_SCHEMA)
        for rowid, product in enumerate(products, start=1):
            row = asdict(product)
            conn.execute(insert, [rowid] + [row[column] for column in columns])
            conn.execute(
                "INSERT INTO products_fts (rowid, name, brand) VALUES (?, ?, ?)",
                (rowid, product.name or "", product.brand or ""),
            )
        meta = {
            "off_version": version,
            "schema_version": OFF_SCHEMA_VERSION,
            "off_snapshot": max(snapshots) if snapshots else "",
            "attribution": OFF_ATTRIBUTION,
            "license": "ODbL 1.0",
            "carbs_note": OFF_CARBS_NOTE,
        }
        conn.executemany("INSERT INTO meta (key, value) VALUES (?, ?)", sorted(meta.items()))
        conn.commit()
    return version


def search(conn: sqlite3.Connection, fts_query: str) -> list[dict]:
    cursor = conn.execute(SEARCH_SQL, (fts_query,))
    names = [description[0] for description in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def recipes_before_estimates(rows: list[dict]) -> list[dict]:
    """A standard recipe goes right before its group S menu estimate (docs/04, phase 6).

    Same rule as recipesBeforeEstimates in src/features/foods/catalog-repository.ts. A recipe
    already ahead of its estimate, or whose estimate is not in the results, stays put.
    """
    result = list(rows)
    for recipe in [r for r in rows if r["quality"] == "recipe" and r["related_source_id"]]:
        ids = [row["source_id"] for row in result]
        if recipe["related_source_id"] not in ids:
            continue
        estimate_at = ids.index(recipe["related_source_id"])
        recipe_at = result.index(recipe)
        if estimate_at < recipe_at:
            result.pop(recipe_at)
            result.insert(estimate_at, recipe)
    return result
