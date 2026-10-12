"""Tests for completing TPCA foods with USDA SR Legacy (docs/02-datos-alimentos.md §5)."""

import pytest

from pipeline.curated import UsdaMapping
from pipeline.records import Food
from pipeline.usda import apply_usda, read_sr_legacy

# Rows as printed in nutrient.csv of the SR Legacy download (April 2018). Total sugars are
# «Sugars, Total»; «Sugars, Total NLEA» is another nutrient, which SR Legacy foods do not use.
NUTRIENT_CSV = (
    '"id","name","unit_name","nutrient_nbr","rank"\n'
    '"1003","Protein","G","203","600.0"\n'
    '"1063","Sugars, Total NLEA","G","269.3","1500.0"\n'
    '"1079","Fiber, total dietary","G","291","1200.0"\n'
    '"1258","Fatty acids, total saturated","G","606","9700.0"\n'
    '"2000","Sugars, Total","G","269","1510.0"\n'
)
FOOD_NUTRIENT_CSV = (
    '"id","fdc_id","nutrient_id","amount","data_points","derivation_id","min","max",'
    '"median","footnote","min_year_acquired"\n'
    '"1","173944","2000","12.23","","","","","","",""\n'
    '"2","173944","1079","2.6","","","","","","",""\n'
    '"3","173944","1258","0.112","","","","","","",""\n'
    '"4","173944","1003","1.09","","","","","","",""\n'
    '"5","170000","1079","3.0","","","","","","",""\n'
)


def write_sr_legacy(tmp_path):
    (tmp_path / "nutrient.csv").write_text(NUTRIENT_CSV, encoding="utf-8")
    (tmp_path / "food_nutrient.csv").write_text(FOOD_NUTRIENT_CSV, encoding="utf-8")
    return tmp_path


def tpca(source_id, basis="100g", **values):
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


def test_reads_sugars_saturated_fat_and_fiber_by_their_names(tmp_path):
    values = read_sr_legacy(write_sr_legacy(tmp_path))

    assert values[173944] == {"sugars_g": 12.23, "fiber_g": 2.6, "sat_fat_g": 0.112}
    assert values[170000] == {"fiber_g": 3.0}


def test_completes_only_what_the_tpca_lack_and_notes_where_it_came_from(tmp_path):
    usda = read_sr_legacy(write_sr_legacy(tmp_path))
    banana = tpca("C70", energy_kcal=89.0, fiber_g=None, sugars_g=None, provenance={"tpca_note": "*"})
    [completed] = apply_usda(
        [banana], [UsdaMapping("C70", 173944, ("sugars_g", "fiber_g"), "Aprobado por el dueño")], usda
    )

    assert completed.sugars_g == 12.23
    assert completed.fiber_g == 2.6
    assert completed.sat_fat_g is None  # not asked
    assert completed.energy_kcal == 89.0
    assert completed.provenance == {
        "tpca_note": "*",
        "completed": {
            "sugars_g": {"source": "USDA FoodData Central, SR Legacy", "fdc_id": 173944},
            "fiber_g": {"source": "USDA FoodData Central, SR Legacy", "fdc_id": 173944},
        },
    }
    assert banana.sugars_g is None  # the input is not changed


def test_never_replaces_a_tpca_value(tmp_path):
    usda = read_sr_legacy(write_sr_legacy(tmp_path))
    with pytest.raises(ValueError, match="C70.*fiber_g"):
        apply_usda([tpca("C70", fiber_g=1.7)], [UsdaMapping("C70", 173944, ("fiber_g",), "ok")], usda)


@pytest.mark.parametrize(
    ("food", "mapping", "match"),
    [
        (tpca("C70"), UsdaMapping("C70", 999, ("fiber_g",), "ok"), "999"),
        (tpca("C70"), UsdaMapping("C70", 170000, ("sugars_g",), "ok"), "sugars_g"),
        (tpca("J1", basis="100ml"), UsdaMapping("J1", 173944, ("fiber_g",), "ok"), "100 ml"),
    ],
)
def test_rejects_a_mapping_that_cannot_be_applied(tmp_path, food, mapping, match):
    usda = read_sr_legacy(write_sr_legacy(tmp_path))
    with pytest.raises(ValueError, match=match):
        apply_usda([food], [mapping], usda)


@pytest.mark.parametrize(
    ("food", "nutrient"),
    [
        # Sugars are part of the available carbohydrates, or of the total when those are missing.
        (tpca("C70", carbs_avail_g=10.0, carbs_total_g=20.0), "sugars_g"),
        (tpca("C70", carbs_total_g=12.0), "sugars_g"),
        (tpca("C70", fat_g=0.1), "sat_fat_g"),
        (tpca("C70", carbs_total_g=2.0), "fiber_g"),
    ],
)
def test_a_value_never_exceeds_its_whole_in_the_tpca(tmp_path, food, nutrient):
    # 173944 has 12.23 g of sugars, 0.112 g of saturated fat and 2.6 g of fiber.
    usda = read_sr_legacy(write_sr_legacy(tmp_path))
    with pytest.raises(ValueError, match=f"C70.*{nutrient}"):
        apply_usda([food], [UsdaMapping("C70", 173944, (nutrient,), "ok")], usda)
