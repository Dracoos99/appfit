"""Tests for out/quality-report.md (docs/02-datos-alimentos.md §10)."""

from pipeline.normalize_off import Excluded, NormalizedProducts
from pipeline.normalize_tpca import ConsolidatedDishes
from pipeline.quality_report import QualityInput, render
from pipeline.records import Food, Product


def generic(source_id, name, group="A", provenance=None, **values):
    return Food("tpca", source_id, "TPCA", "generic", name, group, "100g", "table",
                provenance=provenance, **values)  # fmt: skip


def dish(source_id, name, quality="menu_estimate", strata=("A", "B"), **values):
    provenance = {"method": "median_of_strata", "strata": list(strata)}
    return Food("tpca", source_id, "TPCA", "dish", name, source_id[:2], "100g", quality,
                provenance=provenance, **values)  # fmt: skip


def make_input(golden_rows=30):
    foods = [
        # 4*10 + 4*50 + 9*5 + 2*2 = 289 vs 400 declared: 27.75 % off
        generic("A1", "Harina rara", energy_kcal=400.0, protein_g=10.0, carbs_avail_g=50.0,
                fat_g=5.0, fiber_g=2.0),  # fmt: skip
        generic("A2", "Arroz", energy_kcal=358.0, fiber_g=None),
        generic("F73", "Codorniz", group="F", energy_kcal=199.0,
                provenance={"tpca_note": "**", "origin": "Tabla Boliviana 2005"}),  # fmt: skip
    ]
    dishes = ConsolidatedDishes(
        foods=[
            dish("SE38", "Choclo con queso", energy_kcal=140.0, energy_kcal_min=39.0,
                 energy_kcal_max=239.0),  # fmt: skip
            dish("SS335", "Ají de gallina", quality="table", strata=(), energy_kcal=111.0),
        ],
        name_variants={"SS277": ["Seco, menestra, sarsa", "Seco, menestra. sarsa"]},
    )
    off = NormalizedProducts(
        products=[Product("7750000000001", "Galleta", "X", "100g", 0.5, None, energy_kcal=440.0,
                          protein_g=9.0, fat_g=15.0, carbs_total_g=68.0),
                  Product("7750000000002", "Gaseosa", "Y", "100ml", 0.5, None),
                  Product("7750000000003", "Refresco en polvo", "Z", "100g", 0.5, None,
                          needs_preparation=True)],  # fmt: skip
        excluded=[Excluded("7750000000009", "Raro", "fat_g > 100 g por 100 g (120.0)")],
    )
    return QualityInput(
        food_rows=1125,
        prepared_rows=1103,
        foods=foods,
        dishes=dishes,
        group_names={"A": "CEREALES Y DERIVADOS", "F": "CARNES Y DERIVADOS"},
        off=off,
        off_rows=2,
        golden_rows=golden_rows,
        catalog_version="abc123abc123",
        off_version="def456def456",
    )


def test_lists_counts_coverage_and_findings():
    report = render(make_input())

    assert "1125" in report and "1103" in report
    assert "## Cobertura" in report
    assert "A1" in report and "Harina rara" in report  # energy incoherence over 15 %
    assert "27.8 %" in report
    assert "SE38" in report and "39" in report and "239" in report  # high variability
    assert "Seco, menestra. sarsa" in report  # name variant
    assert "Tabla Boliviana 2005" in report and "F73" in report
    assert "7750000000009" in report and "fat_g > 100" in report
    assert "SS335" in report  # full dish list
    assert "abc123abc123" in report
    assert "| por 100 ml (bebidas) | 1 |" in report
    assert "| para preparar (sin octógonos) | 1 |" in report


def test_says_when_the_control_sample_was_skipped():
    assert "omitida" in render(make_input(golden_rows=None))
    assert "30 filas" in render(make_input(golden_rows=30))
