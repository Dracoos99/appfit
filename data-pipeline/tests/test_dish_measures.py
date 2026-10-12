"""Tests for turning the household measures of a published recipe into grams (docs/02 §2).

curated/dish_recipes.csv names each standard recipe and curated/dish_measures.csv has one
row per ingredient line as printed. A line becomes grams with a TAFERA measure (table I),
with the grams the recipe gives, or with gross grams and TAFERA's edible share. The final
cooked weight is estimated with the cooking factors (table II), as in decision F6-11.
"""

import csv

import pytest

from pipeline.dish_measures import build, load_measures, write_dishes

TABLE1 = ["page", "code", "food", "food_notes", "unit", "unit_notes", "net_g", "net_notes", "kcal",
          "gross_g", "edible_pct", "from_1985"]
RECIPES = ["dish_id", "name", "servings", "related_source_id", "missing_nutrients", "variant_of",
           "variant_label", "source"]
MEASURES = ["dish_id", "line", "amount", "measure", "tafera_code", "source_id", "method", "note", "source"]
FACTORS = ["source_id", "method", "cooked_to_raw_factor", "source"]
OK = "Aprobado por el dueño"
SRC = "CENAN, Almuerzos familiares saludables Huancavelica 2024, p. 26"


def write(path, header, rows):
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)
    return path


@pytest.fixture
def curated(tmp_path):
    write(
        tmp_path / "tafera_table1.csv",
        TABLE1,
        [
            [13, "1-4", "Arroz blanco corriente", "", "Taza loza al ras", "", 281.8, "", 1010, "", 100, 0],
            [40, "4-5", "Aceite vegetal de soya", "", "Cucharada llena", "", 6.6, "", 58, "", 100, 0],
            [71, "12-52", "Papa blanca “perricholi”", "", "Unidad mediana", "", 197.7, "", 192, 225.6, 88, 0],
        ],
    )
    write(
        tmp_path / "cooking_factors.csv",
        FACTORS,
        [
            ["A3", "Graneado", 0.43, "TAFERA 2016, tabla II, p. 76"],
            ["U19", "Frito (perricholi en bastones)", 1.72, "TAFERA 2016, tabla II, p. 83"],
        ],
    )

    def make(recipes, measures):
        write(tmp_path / "dish_recipes.csv", RECIPES, recipes)
        write(tmp_path / "dish_measures.csv", MEASURES, measures)
        return load_measures(tmp_path)

    return make


LOMO = ["dish-lomo-saltado", "Lomo saltado", 4, "SS155", "sodium_mg", "", "Taza de acero", SRC]
LOMO_LOZA = ["dish-lomo-saltado-taza-de-loza", "Lomo saltado (taza de loza)", 4, "", "sodium_mg",
             "dish-lomo-saltado", "Taza de loza", SRC]


def test_each_line_becomes_grams_with_its_conversion_written_down(curated):
    data = curated(
        [LOMO],
        [
            ["dish-lomo-saltado", "1 ¼ tazas de arroz", 1.25, "tafera", "1-4", "A3", "Graneado", "", OK],
            ["dish-lomo-saltado", "400 g (filete de carne)", 400, "grams", "", "F35", "", "", OK],
            ["dish-lomo-saltado", "½ kg de papa blanca", 500, "gross_grams", "12-52", "U19",
             "Frito (perricholi en bastones)", "", OK],
        ],
    )
    _dishes, items = build(data)
    assert [(i.ingredient_source_id, i.grams_raw) for i in items] == [
        ("A3", pytest.approx(352.25)),
        ("F35", 400.0),
        ("U19", pytest.approx(440.0)),
    ]
    assert items[0].source == (
        f"{SRC}: «1 ¼ tazas de arroz» = 1.25 × Taza loza al ras, 281.8 g "
        "(TAFERA 2016, tabla I, p. 13, 1-4)"
    )
    assert items[1].source == f"{SRC}: «400 g (filete de carne)» = 400 g"
    assert items[2].source == (
        f"{SRC}: «½ kg de papa blanca» = 500 g brutos × 88 % comestible "
        "(TAFERA 2016, tabla I, p. 71, 12-52)"
    )


def test_the_cooked_weight_divides_by_each_factor_and_keeps_the_rest_raw(curated):
    data = curated(
        [LOMO],
        [
            ["dish-lomo-saltado", "1 ¼ tazas de arroz", 1.25, "tafera", "1-4", "A3", "Graneado", "", OK],
            ["dish-lomo-saltado", "12 cucharadas de aceite vegetal", 12, "tafera", "4-5", "D9", "", "", OK],
        ],
    )
    [dish], _items = build(data)
    assert dish.final_cooked_grams == pytest.approx(352.25 / 0.43 + 12 * 6.6)
    assert (dish.dish_id, dish.name, dish.servings, dish.related_source_id, dish.missing_nutrients) == (
        "dish-lomo-saltado", "Lomo saltado", 4, "SS155", ("sodium_mg",)
    )
    assert dish.source == f"{SRC}; peso cocido estimado con TAFERA 2016, tabla II (F6-11)"


@pytest.mark.parametrize(
    ("measure", "match"),
    [
        (["dish-lomo-saltado", "1 taza", 1, "tafera", "9-99", "A3", "", "", OK], "9-99"),
        (["dish-lomo-saltado", "1 taza", 1, "tafera", "1-4", "A3", "Hervido", "", OK], "Hervido"),
        (["dish-lomo-saltado", "1 taza", 1, "cup", "1-4", "A3", "", "", OK], "cup"),
        (["dish-otro", "1 taza", 1, "tafera", "1-4", "A3", "", "", OK], "dish-otro"),
    ],
)
def test_rejects_what_cannot_be_traced(curated, measure, match):
    with pytest.raises(ValueError, match=match):
        build(curated([LOMO], [measure]))


def test_a_measure_pending_approval_stops_the_build(curated):
    with pytest.raises(ValueError, match="pending"):
        curated(
            [LOMO],
            [["dish-lomo-saltado", "1 taza", 1, "tafera", "1-4", "A3", "", "", "Propuesta, pendiente de aprobación"]],
        )


def test_writes_dishes_and_items_for_the_catalog(tmp_path, curated):
    data = curated(
        [LOMO, LOMO_LOZA],
        [
            ["dish-lomo-saltado", "400 g (filete de carne)", 400, "grams", "", "F35", "", "", OK],
            ["dish-lomo-saltado-taza-de-loza", "400 g (filete de carne)", 400, "grams", "", "F35", "", "", OK],
        ],
    )
    dishes, items = build(data)
    write_dishes(tmp_path, dishes, items)
    with (tmp_path / "dishes.csv").open(encoding="utf-8", newline="") as file:
        assert list(csv.reader(file)) == [
            ["dish_id", "name", "servings", "final_cooked_grams", "related_source_id", "missing_nutrients",
             "variant_of", "variant_label", "source"],
            ["dish-lomo-saltado", "Lomo saltado", "4", "400", "SS155", "sodium_mg", "", "Taza de acero",
             f"{SRC}; peso cocido estimado con TAFERA 2016, tabla II (F6-11)"],
            ["dish-lomo-saltado-taza-de-loza", "Lomo saltado (taza de loza)", "4", "400", "", "sodium_mg",
             "dish-lomo-saltado", "Taza de loza", f"{SRC}; peso cocido estimado con TAFERA 2016, tabla II (F6-11)"],
        ]
    with (tmp_path / "dish_items.csv").open(encoding="utf-8", newline="") as file:
        assert list(csv.reader(file)) == [
            ["dish_id", "ingredient_source_id", "grams_raw", "source"],
            ["dish-lomo-saltado", "F35", "400", f"{SRC}: «400 g (filete de carne)» = 400 g"],
            ["dish-lomo-saltado-taza-de-loza", "F35", "400", f"{SRC}: «400 g (filete de carne)» = 400 g"],
        ]
