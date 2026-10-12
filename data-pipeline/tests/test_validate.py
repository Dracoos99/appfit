"""Tests for the pipeline validations (docs/02-datos-alimentos.md §10)."""

import sqlite3
from contextlib import closing
from dataclasses import replace

import pytest

from pipeline.catalog_db import write_catalog
from pipeline.parse_tpca import SourceRow
from pipeline.records import Food
from pipeline.validate import (
    GoldenSampleError,
    ValidationError,
    check_counts,
    check_golden,
    check_ranges,
    check_search,
    coverage,
    duplicate_names,
    energy_coherence,
)


def food(source_id="A1", name="Kiwicha", group_code="A", **values):
    return Food("tpca", source_id, "TPCA", "generic", name, group_code, "100g", "table", **values)


def source_row(code="A1", **values):
    return SourceRow(code, "Kiwicha", None, "CEREALES", None, values)


class TestCounts:
    def test_pass_with_the_expected_counts(self):
        check_counts(food_rows=1125, prepared_rows=1103)

    @pytest.mark.parametrize(("foods", "prepared"), [(1124, 1103), (1125, 1100)])
    def test_fail_otherwise(self, foods, prepared):
        with pytest.raises(ValidationError, match="1"):
            check_counts(food_rows=foods, prepared_rows=prepared)


class TestRanges:
    def test_pass_with_sane_values(self):
        check_ranges([source_row(protein_g=12.8, fat_g=None, WATER=99.0)])

    @pytest.mark.parametrize(
        "values", [{"fat_g": 100.5}, {"carbs_total_g": 120.0}, {"fiber_g": -0.1}, {"CA": -3.0}]
    )
    def test_fail_on_impossible_values(self, values):
        with pytest.raises(ValidationError, match="A1"):
            check_ranges([source_row(**values)])


class TestEnergyCoherence:
    def test_uses_available_carbs(self):
        # 4*12.8 + 4*59.8 + 9*6.6 + 2*9.3 = 368.4 vs 351 declared
        result = energy_coherence(
            food(energy_kcal=351.0, protein_g=12.8, carbs_avail_g=59.8, fat_g=6.6, fiber_g=9.3)
        )
        assert result.computed == pytest.approx(368.4)
        assert result.difference == pytest.approx(17.4 / 351)

    def test_falls_back_to_total_minus_fiber(self):
        result = energy_coherence(
            food(energy_kcal=100.0, protein_g=1.0, carbs_total_g=22.0, fat_g=0.0, fiber_g=2.0)
        )
        # 4*1 + 4*(22-2) + 0 + 2*2 = 88
        assert result.computed == pytest.approx(88.0)

    @pytest.mark.parametrize(
        "missing", ["energy_kcal", "protein_g", "fat_g", "fiber_g", "carbs_total_g"]
    )
    def test_skips_when_a_term_is_missing(self, missing):
        values = {"energy_kcal": 100.0, "protein_g": 1.0, "carbs_total_g": 22.0, "fat_g": 0.0}
        values["fiber_g"] = 2.0
        values[missing] = None
        assert energy_coherence(food(**values)) is None


def test_duplicate_names_ignore_case_accents_and_spaces():
    foods = [
        food("U18", "Papa amarilla"),
        food("U99", " papa  Amarilla"),
        food("C1", "Piña"),
        food("C2", "Pina"),
        food("C3", "Palta"),
    ]
    groups = duplicate_names(foods)

    assert sorted(sorted(g) for g in groups) == [["C1", "C2"], ["U18", "U99"]]


class TestGolden:
    HEADER = "source_id,name,energy_kcal,protein_g,fat_g,carbs_total_g,carbs_avail_g,fiber_g,sodium_mg\n"

    def golden(self, tmp_path, *lines):
        path = tmp_path / "golden_tpca.csv"
        path.write_text(self.HEADER + "".join(line + "\n" for line in lines), encoding="utf-8")
        return path

    def foods(self, count=30):
        foods = [food(f"A{i}", f"Alimento {i}", energy_kcal=float(i)) for i in range(1, count + 1)]
        foods[2] = food("A3", "Arroz blanco corriente", energy_kcal=358.0, protein_g=7.8,
                        fat_g=0.7, carbs_total_g=77.6, sodium_mg=19.0)  # fmt: skip
        return foods

    def rows(self, count=30):
        lines = [f"A{i},Alimento {i},{i},,,,,," for i in range(1, count + 1)]
        lines[2] = "A3,Arroz blanco corriente,358,7.8,0.7,77.6,,,19"
        return lines

    def test_passes_when_every_value_matches(self, tmp_path):
        assert check_golden(self.golden(tmp_path, *self.rows()), self.foods()) == 30

    def test_an_empty_file_explains_how_to_fill_it(self, tmp_path):
        with pytest.raises(GoldenSampleError, match="30"):
            check_golden(self.golden(tmp_path), self.foods())

    def test_needs_thirty_rows(self, tmp_path):
        with pytest.raises(GoldenSampleError, match="29"):
            check_golden(self.golden(tmp_path, *self.rows(29)), self.foods())

    def test_a_different_value_fails_with_the_details(self, tmp_path):
        rows = self.rows()
        rows[2] = "A3,Arroz blanco corriente,358,7.9,0.7,77.6,,,19"
        with pytest.raises(ValidationError, match=r"A3.*protein_g.*7\.9.*7\.8"):
            check_golden(self.golden(tmp_path, *rows), self.foods())

    def test_an_empty_cell_must_be_missing_in_the_catalog(self, tmp_path):
        rows = self.rows()
        rows[2] = "A3,Arroz blanco corriente,358,7.8,0.7,77.6,,,"  # sodium left empty
        with pytest.raises(ValidationError, match="sodium_mg"):
            check_golden(self.golden(tmp_path, *rows), self.foods())

    def test_a_value_completed_from_usda_is_not_a_tpca_value(self, tmp_path):
        # The sample copies the TPCA, which leave this fiber empty; USDA's is noted in provenance.
        foods = self.foods()
        usda = {"completed": {"fiber_g": {"source": "USDA FoodData Central, SR Legacy", "fdc_id": 169756}}}
        foods[2] = replace(foods[2], fiber_g=1.3, provenance=usda)
        assert check_golden(self.golden(tmp_path, *self.rows()), foods) == 30
        # Where the TPCA do give the value, USDA's would have replaced it.
        rows = self.rows()
        rows[2] = "A3,Arroz blanco corriente,358,7.8,0.7,77.6,,1.3,19"
        with pytest.raises(ValidationError, match="A3 fiber_g"):
            check_golden(self.golden(tmp_path, *rows), foods)

    def test_an_unknown_code_fails(self, tmp_path):
        rows = self.rows()
        rows[0] = "Z1,Desconocido,1,,,,,,"
        with pytest.raises(ValidationError, match="Z1"):
            check_golden(self.golden(tmp_path, *rows), self.foods())


def test_search_check_on_a_built_catalog(tmp_path):
    path = tmp_path / "catalog.db"
    write_catalog(path, [food("B1", "Ají amarillo"), food("C70", "Plátano de isla")], [], [])
    with closing(sqlite3.connect(path)) as conn:
        check_search(conn)

    other = tmp_path / "other.db"
    write_catalog(other, [food("C3", "Palta")], [], [])
    with closing(sqlite3.connect(other)) as conn, pytest.raises(ValidationError, match="aji"):
        check_search(conn)


def test_coverage_counts_missing_values_per_group():
    foods = [
        food("A1", group_code="A", energy_kcal=1.0, fiber_g=None),
        food("A2", group_code="A", energy_kcal=1.0, fiber_g=2.0),
        food("B1", group_code="B", energy_kcal=None, fiber_g=None),
    ]
    result = coverage(foods)

    assert result.total == 3
    assert result.missing["fiber_g"] == 2
    assert result.missing["energy_kcal"] == 1
    assert result.missing_by_group["A"]["fiber_g"] == 1
    assert result.count_by_group == {"A": 2, "B": 1}
