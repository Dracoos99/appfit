"""Tests for the phase 0 search demo database.

The FTS query strings below are the same ones that src/features/foods/fts-query.test.ts
expects toFtsQuery() to produce. Together the two tests cover the path from what the
user types to the rows that SQLite returns.
"""

import sqlite3
import unicodedata
from contextlib import closing
from pathlib import Path

import pytest

from pipeline.build_search_demo import (
    ASSET_PATH,
    FOODS,
    build_database,
    search,
    validate,
)

AJIES = ["Ají amarillo", "Ají limo", "Ají panca"]
PLATANOS = ["Plátano bellaco", "Plátano de seda"]


@pytest.fixture
def db(tmp_path: Path):
    path = tmp_path / "search-demo.db"
    build_database(path)
    with closing(sqlite3.connect(path)) as conn:
        yield conn


@pytest.mark.parametrize(
    ("fts_query", "expected"),
    [
        ('"aji"*', AJIES),
        ('"ají"*', AJIES),
        ('"AJÍ"*', AJIES),
        ('"platano"*', PLATANOS),
        ('"plátano"*', PLATANOS),
        ('"plat"*', PLATANOS),
        ('"pina"*', ["Piña"]),
        ('"aji"* AND "amar"*', ["Ají amarillo"]),
        ('"ají"* AND "amar"*', ["Ají amarillo"]),
        ('"amar"*', ["Ají amarillo", "Papa amarilla"]),
    ],
)
def test_search_ignores_accents_case_and_matches_prefixes(db, fts_query, expected):
    assert sorted(search(db, fts_query)) == expected


def test_search_without_matches_returns_empty_list(db):
    assert search(db, '"hamburguesa"*') == []


def test_database_has_twenty_foods_with_name_and_group_only(db):
    columns = [row[1] for row in db.execute("PRAGMA table_info(foods)")]
    assert columns == ["id", "name", "group_name"]
    assert db.execute("SELECT count(*) FROM foods").fetchone()[0] == 20


def test_names_are_unique_and_nfc(db):
    names = [row[0] for row in db.execute("SELECT name FROM foods")]
    assert len(set(names)) == len(names)
    assert all(unicodedata.is_normalized("NFC", name) for name in names)


def test_fts_index_passes_integrity_check(db):
    # rank = 1 also compares the index against the external content table.
    db.execute("INSERT INTO foods_fts(foods_fts, rank) VALUES ('integrity-check', 1)")


def test_validate_accepts_a_fresh_build(tmp_path: Path):
    path = tmp_path / "search-demo.db"
    build_database(path)
    validate(path)


def test_validate_rejects_a_stale_index(tmp_path: Path):
    path = tmp_path / "search-demo.db"
    build_database(path)
    with closing(sqlite3.connect(path)) as conn:
        # Same row count, but the index still holds the old name.
        conn.execute("UPDATE foods SET name = 'Tuna' WHERE name = 'Piña'")
        conn.commit()
    with pytest.raises(ValueError, match="integrity"):
        validate(path)


def test_committed_asset_is_up_to_date():
    """Fails when FOODS changes and the asset was not regenerated."""
    assert ASSET_PATH.exists(), "Run: uv run --directory data-pipeline python -m pipeline.build_search_demo"
    validate(ASSET_PATH)
    with closing(sqlite3.connect(ASSET_PATH)) as conn:
        names = sorted(row[0] for row in conn.execute("SELECT name FROM foods"))
    assert names == sorted(name for name, _group in FOODS)
