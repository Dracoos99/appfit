"""Checks on the files committed to assets/db/, the ones the app ships.

They fail when the files are missing or were not rebuilt after a change, and
they compare the committed catalog with the hand-copied control sample.
"""

import csv
import json
import sqlite3
from contextlib import closing
from types import SimpleNamespace

import pytest

from pipeline.paths import ASSETS_DB_DIR, CURATED_DIR, GOLDEN_PATH
from pipeline.validate import (
    EXPECTED_DISHES,
    EXPECTED_FOOD_ROWS,
    GOLDEN_COLUMNS,
    check_golden,
    check_search,
)

REBUILD = "Run: uv run --directory data-pipeline python -m pipeline.build_catalog"


def connect(name: str) -> sqlite3.Connection:
    path = ASSETS_DB_DIR / name
    assert path.exists(), REBUILD
    return sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)


def meta(conn: sqlite3.Connection) -> dict[str, str]:
    return dict(conn.execute("SELECT key, value FROM meta"))


def test_catalog_has_every_food_and_dish():
    with closing(connect("catalog.db")) as conn:
        counts = dict(conn.execute("SELECT kind, count(*) FROM foods WHERE source = 'tpca' GROUP BY kind"))
        qualities = dict(
            conn.execute(
                "SELECT quality, count(*) FROM foods WHERE kind = 'dish' AND source = 'tpca' GROUP BY quality"
            )
        )
        # Standard recipes (phase 6): ten CENAN dishes. The nine served with rice have a steel
        # and a porcelain cup, and only the base one (steel) is a dish of its own.
        recipes = conn.execute("SELECT count(*) FROM foods WHERE quality = 'recipe'").fetchone()[0]
        bases = conn.execute(
            "SELECT count(*) FROM foods WHERE quality = 'recipe' "
            "AND json_extract(provenance, '$.variant_of') IS NULL"
        ).fetchone()[0]
    assert counts == {"generic": EXPECTED_FOOD_ROWS, "dish": EXPECTED_DISHES}
    assert qualities == {"menu_estimate": 515, "table": 52}
    assert (recipes, bases) == (19, 10)



def test_catalog_completes_with_usda_exactly_the_mapped_foods():
    with (CURATED_DIR / "usda_map.csv").open(encoding="utf-8", newline="") as file:
        mapped = {row["source_id"]: int(row["fdc_id"]) for row in csv.DictReader(file)}
    with closing(connect("catalog.db")) as conn:
        completed = {
            source_id: json.loads(values)
            for source_id, values in conn.execute(
                "SELECT source_id, json_extract(provenance, '$.completed') FROM foods "
                "WHERE source = 'tpca' AND json_extract(provenance, '$.completed') IS NOT NULL"
            )
        }
    assert len(mapped) == 289
    assert set(completed) == set(mapped)
    for source_id, values in completed.items():
        assert {value["fdc_id"] for value in values.values()} == {mapped[source_id]}


def test_catalog_search_finds_accented_names():
    with closing(connect("catalog.db")) as conn:
        check_search(conn)


def test_manifest_matches_the_bundled_versions():
    manifest = json.loads((ASSETS_DB_DIR / "manifest.json").read_text(encoding="utf-8"))
    with closing(connect("catalog.db")) as catalog, closing(connect("off.db")) as off:
        assert manifest == {
            "catalog_version": meta(catalog)["catalog_version"],
            "off_version": meta(off)["off_version"],
        }


def test_off_products_are_kept_apart_with_their_licence():
    with closing(connect("off.db")) as conn:
        count = conn.execute("SELECT count(*) FROM products").fetchone()[0]
        assert "Open Database License" in meta(conn)["attribution"]
    assert count > 2000


def test_committed_catalog_matches_the_control_sample():
    with GOLDEN_PATH.open(encoding="utf-8", newline="") as file:
        filled = [row for row in csv.DictReader(file) if any((v or "").strip() for v in row.values())]
    if not filled:
        pytest.skip("tests/golden_tpca.csv está vacío: falta copiar la muestra de control")

    columns = ", ".join(("source_id", *GOLDEN_COLUMNS, "provenance"))
    with closing(connect("catalog.db")) as conn:
        cursor = conn.execute(f"SELECT {columns} FROM foods")
        names = [d[0] for d in cursor.description]
        rows = [dict(zip(names, row)) for row in cursor]
    # provenance says which values came from USDA, and those are not in the TPCA sample.
    foods = [SimpleNamespace(**{**row, "provenance": json.loads(row["provenance"] or "null")}) for row in rows]
    check_golden(GOLDEN_PATH, foods)
