"""Tests for turning TPCA rows into catalog records (docs/02-datos-alimentos.md §2 and §8)."""

import pytest

from pipeline.normalize_tpca import (
    SOURCE_VERSION,
    consolidate_dishes,
    is_high_variability,
    normalize_foods,
)
from pipeline.parse_tpca import SourceRow


def food_row(code="A1", name="Kiwicha", note=None, group="CEREALES Y DERIVADOS", **values):
    base = {"energy_kcal": 351.0, "protein_g": 12.8, "fat_g": 6.6, "CA": 236.0}
    return SourceRow(code, name, note, group, None, base | values)


def dish_row(code="SE1", name="Aguadito de pollo", stratum="A", note=None, **values):
    base = {"energy_kcal": 38.0, "protein_g": 2.0, "carbs_avail_g": 4.8, "CA": 10.0}
    return SourceRow(code, name, note, None, stratum, base | values)


class TestNormalizeFoods:
    def test_maps_a_row_to_a_generic_food(self):
        [food] = normalize_foods([food_row()])

        assert food.source == "tpca"
        assert food.source_id == "A1"
        assert food.source_version == SOURCE_VERSION
        assert food.kind == "generic"
        assert food.quality == "table"
        assert food.basis == "100g"
        assert food.group_code == "A"
        assert food.name == "Kiwicha"
        assert food.energy_kcal == 351.0
        assert food.protein_g == 12.8
        assert food.sugars_g is None  # the TPCA do not report it
        assert food.sat_fat_g is None
        assert food.energy_kcal_min is None
        assert food.nutrients == {"CA": 236.0}
        assert food.provenance is None

    def test_records_the_footnote_origin(self):
        [food] = normalize_foods([food_row(code="F73", name="Codorniz", note="**", group="CARNES")])

        assert food.provenance == {"tpca_note": "**", "origin": "Tabla Boliviana 2005"}

    def test_rejects_a_group_letter_with_two_group_names(self):
        rows = [food_row(code="A1", group="CEREALES"), food_row(code="A2", group="OTRO")]
        with pytest.raises(ValueError):
            normalize_foods(rows)


class TestConsolidateDishes:
    def test_median_of_an_odd_number_of_strata_and_energy_range(self):
        rows = [
            dish_row(stratum="A", energy_kcal=38.0),
            dish_row(stratum="B", energy_kcal=43.0),
            dish_row(stratum="C", energy_kcal=45.0),
        ]
        [dish] = consolidate_dishes(rows).foods

        assert dish.source_id == "SE1"
        assert dish.kind == "dish"
        assert dish.quality == "menu_estimate"
        assert dish.group_code == "SE"
        assert dish.energy_kcal == 43.0
        assert (dish.energy_kcal_min, dish.energy_kcal_max) == (38.0, 45.0)
        assert dish.provenance == {"method": "median_of_strata", "strata": ["A", "B", "C"]}

    def test_median_of_an_even_number_averages_the_two_central_values(self):
        rows = [dish_row(stratum="A", energy_kcal=38.0), dish_row(stratum="B", energy_kcal=43.0)]
        [dish] = consolidate_dishes(rows).foods

        assert dish.energy_kcal == 40.5

    def test_missing_values_are_skipped_and_all_missing_stays_missing(self):
        rows = [
            dish_row(stratum="A", carbs_avail_g=None, fiber_g=None),
            dish_row(stratum="B", carbs_avail_g=4.8, fiber_g=None),
            dish_row(stratum="C", carbs_avail_g=5.4, fiber_g=None),
        ]
        [dish] = consolidate_dishes(rows).foods

        assert dish.carbs_avail_g == pytest.approx(5.1)
        assert dish.fiber_g is None

    def test_micronutrients_use_the_median_too(self):
        rows = [dish_row(stratum="A", CA=10.0), dish_row(stratum="B", CA=8.0), dish_row(stratum="C")]
        [dish] = consolidate_dishes(rows).foods

        assert dish.nutrients["CA"] == 10.0

    def test_groups_by_code_not_by_name(self):
        rows = [
            dish_row(code="SE25", name="Cebiche de pescado"),
            dish_row(code="SS59", name="Cebiche de pescado"),
        ]
        assert [d.source_id for d in consolidate_dishes(rows).foods] == ["SE25", "SS59"]

    def test_uses_the_most_frequent_spelling_and_reports_the_variants(self):
        rows = [
            dish_row(code="SS277", name="Seco, menestra. sarsa", stratum="A"),
            dish_row(code="SS277", name="Seco, menestra, sarsa", stratum="C"),
            dish_row(code="SS277", name="Seco, menestra, sarsa", stratum="D"),
        ]
        result = consolidate_dishes(rows)

        assert result.foods[0].name == "Seco, menestra, sarsa"
        assert result.name_variants == {"SS277": ["Seco, menestra, sarsa", "Seco, menestra. sarsa"]}

    def test_a_dish_without_stratum_is_a_laboratory_analysis(self):
        rows = [dish_row(code="SS335", name="Ají de gallina", stratum=None, note="*")]
        [dish] = consolidate_dishes(rows).foods

        assert dish.kind == "dish"
        assert dish.quality == "table"
        assert dish.energy_kcal == 38.0
        assert dish.energy_kcal_min is None
        assert dish.energy_kcal_max is None
        assert dish.provenance == {
            "tpca_note": "*",
            "origin": "Información proveniente de análisis químico",
        }

    def test_a_survey_dish_keeps_its_footnote(self):
        rows = [dish_row(code="SE144", name="Ensalada de palta", stratum="C", note="*")]
        [dish] = consolidate_dishes(rows).foods

        assert dish.quality == "menu_estimate"
        assert dish.provenance == {
            "method": "median_of_strata",
            "strata": ["C"],
            "tpca_note": "*",
            "origin": "Información proveniente de análisis químico",
        }

    def test_rejects_mixing_rows_with_and_without_stratum(self):
        rows = [dish_row(stratum="A"), dish_row(stratum=None)]
        with pytest.raises(ValueError):
            consolidate_dishes(rows)


@pytest.mark.parametrize(
    ("minimum", "maximum", "expected"),
    [(39.0, 239.0, True), (82.0, 99.0, False), (50.0, 100.0, False), (None, None, False)],
)
def test_high_variability_means_max_above_twice_min(minimum, maximum, expected):
    assert is_high_variability(minimum, maximum) is expected
