"""Tests for the standard recipes of curated/dishes.csv (docs/04, phase 6)."""

import pytest

from pipeline.curated import Dish, DishItem, Serving
from pipeline.records import Food
from pipeline.standard_recipes import build_dishes


def food(source_id, basis="100g", **values):
    return Food(
        source="tpca",
        source_id=source_id,
        source_version="TPCA 11.ª ed. 2025",
        kind="generic",
        name=source_id,
        group_code=source_id[0],
        basis=basis,
        quality="table",
        **values,
    )


RICE = food("A12", energy_kcal=358.0, protein_g=7.8, fat_g=0.7, carbs_total_g=77.6, fiber_g=1.2, sodium_mg=19.0)
CHICKEN = food("G3", energy_kcal=120.0, protein_g=21.0, fat_g=3.5, carbs_total_g=0.0, fiber_g=0.0, sodium_mg=70.0)
DISH = Dish("dish-arroz-con-pollo", "Arroz con pollo", 4, 1800.0, "SS33", "CENAN, recetario, p. 12")
ITEMS = [
    DishItem("dish-arroz-con-pollo", "A12", 400.0, "CENAN, recetario, p. 12"),
    DishItem("dish-arroz-con-pollo", "G3", 600.0, "CENAN, recetario, p. 12"),
]


def test_values_match_the_manual_calculation_of_the_ingredients():
    [dish], _items, _servings = build_dishes([DISH], ITEMS, [RICE, CHICKEN])

    # Manual: 4 × 358 + 6 × 120 = 2,152 kcal in 1,800 g of cooked dish → 119.56 per 100 g.
    assert dish.energy_kcal == pytest.approx((4 * 358 + 6 * 120) / 18)
    assert dish.protein_g == pytest.approx((4 * 7.8 + 6 * 21) / 18)
    assert dish.sodium_mg == pytest.approx((4 * 19 + 6 * 70) / 18)


def test_a_recipe_is_a_curated_dish_with_its_source():
    [dish], items, servings = build_dishes([DISH], ITEMS, [RICE, CHICKEN])

    assert (dish.source, dish.source_id, dish.kind, dish.quality, dish.basis) == (
        "curated",
        "dish-arroz-con-pollo",
        "dish",
        "recipe",
        "100g",
    )
    assert dish.related_source_id == "SS33"
    assert dish.provenance == {
        "recipe_source": "CENAN, recetario, p. 12",
        "servings": 4,
        "final_cooked_grams": 1800.0,
    }
    assert items == [("dish-arroz-con-pollo", "A12", 400.0), ("dish-arroz-con-pollo", "G3", 600.0)]
    assert servings == [Serving("dish-arroz-con-pollo", "1 porción", 450.0, True, "CENAN, recetario, p. 12")]


def test_a_value_missing_in_an_ingredient_is_missing_in_the_recipe():
    no_sugar = food("B1", energy_kcal=20.0, sugars_g=None)
    items = ITEMS + [DishItem("dish-arroz-con-pollo", "B1", 100.0, "src")]
    [dish], _items, _servings = build_dishes([DISH], items, [RICE, CHICKEN, no_sugar])

    assert dish.sugars_g is None
    assert dish.carbs_avail_g is None
    assert dish.energy_kcal == pytest.approx((4 * 358 + 6 * 120 + 20) / 18)


def test_rejects_an_ingredient_per_100_ml():
    milk = food("J1", basis="100ml", energy_kcal=60.0)
    with pytest.raises(ValueError, match="J1"):
        build_dishes([DISH], [DishItem("dish-arroz-con-pollo", "J1", 200.0, "src")], [milk])


def test_a_recipe_notes_the_values_its_ingredients_got_from_usda():
    usda = {"source": "USDA FoodData Central, SR Legacy", "fdc_id": 168880}
    rice = food("A12", energy_kcal=358.0, fiber_g=1.3, provenance={"completed": {"fiber_g": usda}})
    chicken = food("G3", energy_kcal=120.0, fiber_g=0.0)
    [dish], _items, _servings = build_dishes([DISH], ITEMS, [rice, chicken])

    assert dish.provenance["completed"] == {
        "fiber_g": {"source": "USDA FoodData Central, SR Legacy", "ingredients": ["A12"]}
    }


def test_a_recipe_without_usda_values_has_no_note():
    [dish], _items, _servings = build_dishes([DISH], ITEMS, [RICE, CHICKEN])
    assert "completed" not in dish.provenance


def test_a_nutrient_the_source_leaves_without_amount_is_unknown_in_the_recipe():
    dish = Dish(
        "dish-arroz-con-pollo", "Arroz con pollo", 4, 1800.0, None, "CENAN", missing_nutrients=("sodium_mg",)
    )
    [recipe], _items, _servings = build_dishes([dish], ITEMS, [RICE, CHICKEN])

    assert recipe.sodium_mg is None
    assert recipe.energy_kcal == pytest.approx((4 * 358 + 6 * 120) / 18)
    assert recipe.provenance["missing"] == ["sodium_mg"]


def test_each_variant_of_a_recipe_lists_the_whole_group_in_its_provenance():
    acero = Dish("dish-arroz-con-pollo", "Arroz con pollo", 4, 1800.0, "SS33", "CENAN", variant_label="Taza de acero")
    loza = Dish(
        "dish-arroz-con-pollo-loza", "Arroz con pollo (taza de loza)", 4, 2000.0, None, "CENAN",
        variant_of="dish-arroz-con-pollo", variant_label="Taza de loza",
    )
    items = ITEMS + [
        DishItem("dish-arroz-con-pollo-loza", "A12", 550.0, "CENAN"),
        DishItem("dish-arroz-con-pollo-loza", "G3", 600.0, "CENAN"),
    ]
    recipes, _items, _servings = build_dishes([acero, loza], items, [RICE, CHICKEN])

    group = [
        {"source_id": "dish-arroz-con-pollo", "label": "Taza de acero"},
        {"source_id": "dish-arroz-con-pollo-loza", "label": "Taza de loza"},
    ]
    assert recipes[0].provenance["variants"] == group
    assert "variant_of" not in recipes[0].provenance
    assert recipes[1].provenance["variants"] == group
    assert recipes[1].provenance["variant_of"] == "dish-arroz-con-pollo"
