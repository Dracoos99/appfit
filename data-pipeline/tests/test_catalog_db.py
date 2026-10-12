"""Tests for writing catalog.db and off.db (docs/02-datos-alimentos.md §8)."""

import json
import sqlite3
from contextlib import closing

from pipeline.catalog_db import SEARCH_SQL, search, write_catalog, write_off
from pipeline.curated import Alias, Serving
from pipeline.records import Food, Product


def food(source_id, name, group_code="C", **values):
    return Food(
        source="tpca",
        source_id=source_id,
        source_version="TPCA 11.ª ed. 2025",
        kind="generic",
        name=name,
        group_code=group_code,
        basis="100g",
        quality="table",
        **values,
    )


FOODS = [
    food("C55", "Palta", energy_kcal=160.0, nutrients={"CA": 12.0, "VITC": None}),
    food("C70", "Plátano de isla", energy_kcal=75.0),
    food("B1", "Ají amarillo", group_code="B", energy_kcal=None),
    Food(
        source="tpca",
        source_id="SE74",
        source_version="TPCA 11.ª ed. 2025",
        kind="dish",
        name="Papa a la huancaína",
        group_code="SE",
        basis="100g",
        quality="menu_estimate",
        energy_kcal=150.5,
        energy_kcal_min=120.0,
        energy_kcal_max=180.0,
        provenance={"strata": ["A", "B"], "method": "median_of_strata"},
    ),
]
ALIASES = [Alias("C55", "Aguacate", "doc")]
SERVINGS = [Serving("C70", "1 unidad", 120.0, True, "balanza propia")]


def build(tmp_path, foods=FOODS, name="catalog.db"):
    path = tmp_path / name
    version = write_catalog(path, foods, ALIASES, SERVINGS)
    return path, version


def rows(path, sql, params=()):
    with closing(sqlite3.connect(path)) as conn:
        return conn.execute(sql, params).fetchall()


def test_writes_foods_with_their_columns(tmp_path):
    path, _ = build(tmp_path)

    [row] = rows(
        path,
        "SELECT source, source_id, kind, name, group_code, basis, quality, energy_kcal, "
        "energy_kcal_min, energy_kcal_max, provenance FROM foods WHERE source_id = 'SE74'",
    )
    assert row[:10] == (
        "tpca", "SE74", "dish", "Papa a la huancaína", "SE", "100g", "menu_estimate",
        150.5, 120.0, 180.0,
    )  # fmt: skip
    assert json.loads(row[10]) == {"method": "median_of_strata", "strata": ["A", "B"]}
    assert rows(path, "SELECT count(*) FROM foods") == [(4,)]


def test_missing_values_are_null(tmp_path):
    path, _ = build(tmp_path)

    assert rows(path, "SELECT energy_kcal FROM foods WHERE source_id = 'B1'") == [(None,)]


def test_only_present_micronutrients_are_stored(tmp_path):
    path, _ = build(tmp_path)

    assert rows(
        path,
        "SELECT n.nutrient_code, n.value FROM food_nutrients n JOIN foods f ON f.id = n.food_id",
    ) == [("CA", 12.0)]


def test_aliases_and_servings_are_linked_to_their_food(tmp_path):
    path, _ = build(tmp_path)

    assert rows(
        path, "SELECT f.source_id, a.alias FROM food_aliases a JOIN foods f ON f.id = a.food_id"
    ) == [("C55", "Aguacate")]
    assert rows(
        path,
        "SELECT f.source_id, s.label, s.grams, s.is_default, s.source "
        "FROM food_servings s JOIN foods f ON f.id = s.food_id",
    ) == [("C70", "1 unidad", 120.0, 1, "balanza propia")]


def test_search_ignores_accents_and_uses_aliases(tmp_path):
    path, _ = build(tmp_path)

    with closing(sqlite3.connect(path)) as conn:
        assert [r["name"] for r in search(conn, '"aji"*')] == ["Ají amarillo"]
        assert [r["name"] for r in search(conn, '"platano"*')] == ["Plátano de isla"]
        assert [r["name"] for r in search(conn, '"aguacate"*')] == ["Palta"]
        assert search(conn, '"hamburguesa"*') == []


def test_search_sql_returns_the_columns_the_app_reads():
    assert "f.source_id" in SEARCH_SQL
    assert "f.basis" in SEARCH_SQL
    assert "f.energy_kcal" in SEARCH_SQL
    assert "MATCH ?" in SEARCH_SQL


def test_meta_has_a_content_version(tmp_path):
    path, version = build(tmp_path)

    meta = dict(rows(path, "SELECT key, value FROM meta"))
    assert meta["catalog_version"] == version
    assert len(version) == 12
    assert "Instituto Nacional de Salud" in meta["attribution"]
    assert json.loads(meta["nutrient_units"])["CA"] == "mg"


def test_same_content_gives_the_same_file_and_version(tmp_path):
    first, version_1 = build(tmp_path, name="a.db")
    second, version_2 = build(tmp_path, name="b.db")

    assert version_1 == version_2
    assert first.read_bytes() == second.read_bytes()


def test_changing_a_value_changes_the_version(tmp_path):
    _, version_1 = build(tmp_path, name="a.db")
    changed = [food("C55", "Palta", energy_kcal=161.0)] + FOODS[1:]
    _, version_2 = build(tmp_path, foods=changed, name="b.db")

    assert version_1 != version_2


def test_fts_index_passes_integrity_check(tmp_path):
    path, _ = build(tmp_path)

    with closing(sqlite3.connect(path)) as conn:
        conn.execute("INSERT INTO foods_fts(foods_fts) VALUES ('integrity-check')")


def product(barcode, name, brand=None, **values):
    return Product(barcode, name, brand, "100g", 0.5, "2025-10-11T00:00:00Z", **values)


def test_writes_off_products_with_search_and_meta(tmp_path):
    path = tmp_path / "off.db"
    version = write_off(
        path,
        [product("7750000000001", "Galleta de soda", "Field", energy_kcal=440.0),
         product("7750000000002", None, None, needs_preparation=True)],
    )  # fmt: skip

    assert rows(
        path,
        "SELECT barcode, name, brand, energy_kcal, needs_preparation FROM products ORDER BY barcode",
    ) == [
        ("7750000000001", "Galleta de soda", "Field", 440.0, 0),
        ("7750000000002", None, None, None, 1),
    ]
    found = rows(
        path,
        "SELECT p.barcode FROM products_fts JOIN products p ON p.rowid = products_fts.rowid "
        "WHERE products_fts MATCH ?",
        ('"field"*',),
    )
    assert found == [("7750000000001",)]
    meta = dict(rows(path, "SELECT key, value FROM meta"))
    assert meta["off_version"] == version
    assert meta["off_snapshot"] == "2025-10-11T00:00:00Z"
    assert meta["schema_version"] == "2"
    assert "Open Database License" in meta["attribution"]


# --- Phase 6: standard recipes and cooking factors ---

from pipeline.catalog_db import SCHEMA_VERSION, recipes_before_estimates  # noqa: E402
from pipeline.curated import CookingFactor  # noqa: E402

RECIPE = Food(
    source="curated",
    source_id="dish-papa-a-la-huancaina",
    source_version="Recetas estándar de AppFit",
    kind="dish",
    name="Papa a la huancaína",
    group_code=None,
    basis="100g",
    quality="recipe",
    energy_kcal=140.0,
    related_source_id="SE74",
    provenance={"recipe_source": "CENAN", "servings": 4, "final_cooked_grams": 800.0},
)


def test_writes_recipe_ingredients_and_cooking_factors(tmp_path):
    path = tmp_path / "catalog.db"
    write_catalog(
        path,
        FOODS + [RECIPE],
        ALIASES,
        SERVINGS,
        recipe_items=[("dish-papa-a-la-huancaina", "B1", 50.0)],
        cooking_factors=[CookingFactor("C70", "sancochado", 0.95, "TAFERA tabla II")],
    )

    assert rows(
        path,
        "SELECT f.source_id, r.ingredient_source_id, r.grams_raw FROM food_recipe_items r "
        "JOIN foods f ON f.id = r.food_id",
    ) == [("dish-papa-a-la-huancaina", "B1", 50.0)]
    assert rows(
        path,
        "SELECT f.source_id, c.method, c.cooked_to_raw_factor, c.source FROM food_cooking_factors c "
        "JOIN foods f ON f.id = c.food_id",
    ) == [("C70", "sancochado", 0.95, "TAFERA tabla II")]
    assert rows(path, "SELECT value FROM meta WHERE key = 'schema_version'") == [(SCHEMA_VERSION,)]
    assert SCHEMA_VERSION == "2"


def test_a_standard_recipe_comes_before_its_menu_estimate(tmp_path):
    path = tmp_path / "catalog.db"
    write_catalog(path, FOODS + [RECIPE], ALIASES, SERVINGS)

    with closing(sqlite3.connect(path)) as conn:
        found = recipes_before_estimates(search(conn, '"huancaina"*'))
    assert [r["source_id"] for r in found] == ["dish-papa-a-la-huancaina", "SE74"]


def test_recipes_before_estimates_moves_only_a_recipe_behind_its_estimate():
    rows_in = [
        {"source_id": "SE74", "quality": "menu_estimate", "related_source_id": None},
        {"source_id": "C55", "quality": "table", "related_source_id": None},
        {"source_id": "dish-a", "quality": "recipe", "related_source_id": "SE74"},
        {"source_id": "dish-b", "quality": "recipe", "related_source_id": "SS1"},
    ]
    assert [r["source_id"] for r in recipes_before_estimates(rows_in)] == [
        "dish-a",
        "SE74",
        "C55",
        "dish-b",
    ]
    # Already before: nothing moves.
    assert recipes_before_estimates(rows_in[2:3] + rows_in[:2]) == rows_in[2:3] + rows_in[:2]


def test_a_recipe_variant_is_not_searched_but_stays_in_the_catalog(tmp_path):
    # The detail of the recipe offers its variants (taza de acero o de loza); the search
    # shows only the one chosen by default.
    loza = Food(
        source="curated",
        source_id="dish-papa-a-la-huancaina-taza-de-loza",
        source_version="Recetas estándar de AppFit",
        kind="dish",
        name="Papa a la huancaína (taza de loza)",
        group_code=None,
        basis="100g",
        quality="recipe",
        energy_kcal=138.0,
        provenance={"variant_of": "dish-papa-a-la-huancaina", "servings": 4, "final_cooked_grams": 900.0},
    )
    path = tmp_path / "catalog.db"
    write_catalog(path, FOODS + [RECIPE, loza], ALIASES, SERVINGS)

    with closing(sqlite3.connect(path)) as conn:
        found = search(conn, '"huancaina"*')
    assert [r["source_id"] for r in found] == ["SE74", "dish-papa-a-la-huancaina"]
    assert rows(path, "SELECT name FROM foods WHERE source_id = ?", (loza.source_id,)) == [
        ("Papa a la huancaína (taza de loza)",)
    ]
