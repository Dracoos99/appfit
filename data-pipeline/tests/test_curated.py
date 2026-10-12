"""Tests for the hand-maintained CSV files in curated/ (docs/02-datos-alimentos.md §10)."""

from pathlib import Path

import pytest

from pipeline.curated import Alias, Serving, load_aliases, load_servings

KNOWN = {"A1", "C70", "SS155"}


def write(tmp_path: Path, name: str, text: str) -> Path:
    path = tmp_path / name
    path.write_text(text, encoding="utf-8")
    return path


def test_loads_aliases(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nC70,Banano de isla,doc §9\n")

    assert load_aliases(path, KNOWN) == [Alias("C70", "Banano de isla", "doc §9")]


def test_a_template_with_only_the_header_is_empty(tmp_path):
    path = write(tmp_path, "servings.csv", "source_id,label,grams,is_default,source\n")

    assert load_servings(path, KNOWN) == []


def test_every_row_needs_a_source(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nA1,Amaranto,\n")

    with pytest.raises(ValueError, match="line 2.*source"):
        load_aliases(path, KNOWN)


def test_rejects_a_missing_column(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias\nA1,Amaranto\n")

    with pytest.raises(ValueError, match="source"):
        load_aliases(path, KNOWN)


def test_rejects_an_unknown_tpca_code(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nZ9,Algo,doc\n")

    with pytest.raises(ValueError, match="Z9"):
        load_aliases(path, KNOWN)


def test_rejects_a_curated_id_without_prefix(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nlomo-saltado,Lomo,doc\n")

    with pytest.raises(ValueError, match="prefix"):
        load_aliases(path, KNOWN)


def test_accepts_a_known_curated_id_with_prefix(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\ndish-lomo-saltado,Lomito,doc\n")

    assert load_aliases(path, KNOWN | {"dish-lomo-saltado"})[0].source_id == "dish-lomo-saltado"


def test_loads_servings(tmp_path):
    path = write(
        tmp_path,
        "servings.csv",
        "source_id,label,grams,is_default,source\nC70,1 unidad,120,1,balanza propia\n",
    )

    assert load_servings(path, KNOWN) == [Serving("C70", "1 unidad", 120.0, True, "balanza propia")]


@pytest.mark.parametrize("grams", ["0", "-5", "abc"])
def test_serving_grams_must_be_positive(tmp_path, grams):
    path = write(
        tmp_path, "servings.csv", f"source_id,label,grams,is_default,source\nC70,1 u,{grams},0,x\n"
    )

    with pytest.raises(ValueError):
        load_servings(path, KNOWN)


# --- Phase 6: cooking factors, USDA map and standard recipes ---

from pipeline.curated import (  # noqa: E402
    CookingFactor,
    Dish,
    DishItem,
    UsdaMapping,
    load_cooking_factors,
    load_dish_items,
    load_dishes,
    load_usda_map,
)

PHASE6_KNOWN = {"A1", "A12", "C70", "SS155", "SS33"}


def test_loads_cooking_factors(tmp_path):
    path = write(
        tmp_path,
        "cooking_factors.csv",
        "source_id,method,cooked_to_raw_factor,source\nA12,hervido,0.42,TAFERA tabla II p. 120\n",
    )
    assert load_cooking_factors(path, PHASE6_KNOWN) == [
        CookingFactor("A12", "hervido", 0.42, "TAFERA tabla II p. 120")
    ]


@pytest.mark.parametrize(
    ("row", "match"),
    [
        ("A12,hervido,0,TAFERA", "positive"),
        ("A12,hervido,x,TAFERA", "number"),
        ("A12,,0.4,TAFERA", "method"),
        ("A12,hervido,0.4,", "source"),
        ("Z9,hervido,0.4,TAFERA", "Z9"),
    ],
)
def test_rejects_bad_cooking_factors(tmp_path, row, match):
    path = write(tmp_path, "cooking_factors.csv", f"source_id,method,cooked_to_raw_factor,source\n{row}\n")
    with pytest.raises(ValueError, match=match):
        load_cooking_factors(path, PHASE6_KNOWN)


def test_rejects_a_repeated_cooking_method(tmp_path):
    path = write(
        tmp_path,
        "cooking_factors.csv",
        "source_id,method,cooked_to_raw_factor,source\nA12,hervido,0.4,T\nA12,hervido,0.5,T\n",
    )
    with pytest.raises(ValueError, match="repeated"):
        load_cooking_factors(path, PHASE6_KNOWN)


def test_loads_the_usda_map(tmp_path):
    path = write(
        tmp_path,
        "usda_map.csv",
        "source_id,fdc_id,nutrients,source\nC70,173944,sugars_g;fiber_g,Aprobado por el dueño\n",
    )
    assert load_usda_map(path, PHASE6_KNOWN) == [
        UsdaMapping("C70", 173944, ("sugars_g", "fiber_g"), "Aprobado por el dueño")
    ]


@pytest.mark.parametrize(
    ("row", "match"),
    [
        ("C70,abc,sugars_g,ok", "fdc_id"),
        ("C70,173944,energy_kcal,ok", "energy_kcal"),
        ("C70,173944,,ok", "nutrients"),
        ("C70,173944,sugars_g,", "source"),
        # The owner approves the map food by food: a proposal not yet approved stops the build.
        ('C70,173944,sugars_g,"Propuesta de Claude Code, pendiente de aprobación"', "pending"),
    ],
)
def test_rejects_bad_usda_rows(tmp_path, row, match):
    path = write(tmp_path, "usda_map.csv", f"source_id,fdc_id,nutrients,source\n{row}\n")
    with pytest.raises(ValueError, match=match):
        load_usda_map(path, PHASE6_KNOWN)


def test_rejects_a_food_mapped_twice_to_usda(tmp_path):
    path = write(
        tmp_path,
        "usda_map.csv",
        "source_id,fdc_id,nutrients,source\nC70,1,sugars_g,ok\nC70,2,fiber_g,ok\n",
    )
    with pytest.raises(ValueError, match="C70"):
        load_usda_map(path, PHASE6_KNOWN)


DISHES = (
    "dish_id,name,servings,final_cooked_grams,related_source_id,source\n"
    "dish-arroz-con-pollo,Arroz con pollo,4,1800,SS33,CENAN recetario p. 12\n"
    "dish-aji-de-gallina,Ají de gallina,6,2100,,CENAN recetario p. 20\n"
)


def test_loads_standard_recipes(tmp_path):
    path = write(tmp_path, "dishes.csv", DISHES)
    assert load_dishes(path, PHASE6_KNOWN) == [
        Dish("dish-arroz-con-pollo", "Arroz con pollo", 4, 1800.0, "SS33", "CENAN recetario p. 12"),
        Dish("dish-aji-de-gallina", "Ají de gallina", 6, 2100.0, None, "CENAN recetario p. 20"),
    ]


@pytest.mark.parametrize(
    ("row", "match"),
    [
        ("arroz,Arroz,4,1800,,src", "dish-"),
        ("dish-a,Arroz,0,1800,,src", "servings"),
        ("dish-a,Arroz,2.5,1800,,src", "servings"),
        ("dish-a,Arroz,4,0,,src", "final_cooked_grams"),
        ("dish-a,Arroz,4,1800,ZZ1,src", "ZZ1"),
        ("dish-a,,4,1800,,src", "name"),
        ("dish-a,Arroz,4,1800,,", "source"),
    ],
)
def test_rejects_bad_recipes(tmp_path, row, match):
    path = write(
        tmp_path,
        "dishes.csv",
        f"dish_id,name,servings,final_cooked_grams,related_source_id,source\n{row}\n",
    )
    with pytest.raises(ValueError, match=match):
        load_dishes(path, PHASE6_KNOWN)


def test_loads_recipe_ingredients_and_needs_one_per_recipe(tmp_path):
    dishes = load_dishes(write(tmp_path, "dishes.csv", DISHES), PHASE6_KNOWN)
    items = write(
        tmp_path,
        "dish_items.csv",
        "dish_id,ingredient_source_id,grams_raw,source\n"
        "dish-arroz-con-pollo,A12,400,CENAN recetario p. 12\n"
        "dish-aji-de-gallina,A1,300,CENAN recetario p. 20\n",
    )
    assert load_dish_items(items, dishes, PHASE6_KNOWN) == [
        DishItem("dish-arroz-con-pollo", "A12", 400.0, "CENAN recetario p. 12"),
        DishItem("dish-aji-de-gallina", "A1", 300.0, "CENAN recetario p. 20"),
    ]

    only_one = write(
        tmp_path,
        "dish_items.csv",
        "dish_id,ingredient_source_id,grams_raw,source\ndish-arroz-con-pollo,A12,400,src\n",
    )
    with pytest.raises(ValueError, match="dish-aji-de-gallina"):
        load_dish_items(only_one, dishes, PHASE6_KNOWN)


@pytest.mark.parametrize(
    ("row", "match"),
    [
        ("dish-otro,A12,400,src", "dish-otro"),
        ("dish-arroz-con-pollo,Z9,400,src", "Z9"),
        ("dish-arroz-con-pollo,SS33,400,src", "dish"),
        ("dish-arroz-con-pollo,A12,0,src", "grams_raw"),
        ("dish-arroz-con-pollo,A12,400,", "source"),
    ],
)
def test_rejects_bad_ingredients(tmp_path, row, match):
    dishes = [Dish("dish-arroz-con-pollo", "Arroz con pollo", 4, 1800.0, None, "src")]
    path = write(tmp_path, "dish_items.csv", f"dish_id,ingredient_source_id,grams_raw,source\n{row}\n")
    with pytest.raises(ValueError, match=match):
        load_dish_items(path, dishes, PHASE6_KNOWN)


def test_a_recipe_can_name_the_nutrients_its_source_leaves_without_amount(tmp_path):
    # «Sal yodada con moderación»: the salt has no amount, so the sodium stays unknown.
    path = write(
        tmp_path,
        "dishes.csv",
        "dish_id,name,servings,final_cooked_grams,related_source_id,missing_nutrients,source\n"
        "dish-lomo,Lomo saltado,4,1500,,sodium_mg,CENAN p. 26\n"
        "dish-tacu,Tacu tacu,4,1400,,,CENAN p. 40\n",
    )
    assert [d.missing_nutrients for d in load_dishes(path, PHASE6_KNOWN)] == [("sodium_mg",), ()]


def test_rejects_a_missing_nutrient_that_is_not_a_catalog_column(tmp_path):
    path = write(
        tmp_path,
        "dishes.csv",
        "dish_id,name,servings,final_cooked_grams,related_source_id,missing_nutrients,source\n"
        "dish-lomo,Lomo saltado,4,1500,,salt,CENAN p. 26\n",
    )
    with pytest.raises(ValueError, match="salt"):
        load_dishes(path, PHASE6_KNOWN)


VARIANT_HEADER = (
    "dish_id,name,servings,final_cooked_grams,related_source_id,missing_nutrients,"
    "variant_of,variant_label,source\n"
)


def test_a_recipe_can_have_variants_of_the_same_dish(tmp_path):
    path = write(
        tmp_path,
        "dishes.csv",
        VARIANT_HEADER
        + "dish-lomo,Lomo saltado,4,1500,,,,Taza de acero,CENAN p. 26\n"
        + "dish-lomo-loza,Lomo saltado (taza de loza),4,1700,,,dish-lomo,Taza de loza,CENAN p. 26\n",
    )
    assert [(d.dish_id, d.variant_of, d.variant_label) for d in load_dishes(path, PHASE6_KNOWN)] == [
        ("dish-lomo", None, "Taza de acero"),
        ("dish-lomo-loza", "dish-lomo", "Taza de loza"),
    ]


@pytest.mark.parametrize(
    ("rows", "match"),
    [
        ("dish-b,B,4,1700,,,dish-zz,Taza de loza,src\n", "dish-zz"),
        ("dish-a,A,4,1500,,,,Taza de acero,src\ndish-b,B,4,1700,,,dish-a,,src\n", "variant_label"),
        ("dish-a,A,4,1500,,,,,src\ndish-b,B,4,1700,,,dish-a,Taza de loza,src\n", "variant_label"),
        (
            "dish-a,A,4,1500,,,,Taza de acero,src\ndish-b,B,4,1700,,,dish-a,Taza de loza,src\n"
            "dish-c,C,4,1700,,,dish-b,Otra,src\n",
            "dish-b",
        ),
        ("dish-a,A,4,1500,,,,Taza de acero,src\ndish-b,B,4,1700,SS33,,dish-a,Taza de loza,src\n", "SS33"),
    ],
)
def test_rejects_variants_that_do_not_form_a_group(tmp_path, rows, match):
    path = write(tmp_path, "dishes.csv", VARIANT_HEADER + rows)
    with pytest.raises(ValueError, match=match):
        load_dishes(path, PHASE6_KNOWN)
