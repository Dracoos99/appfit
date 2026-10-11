"""Tests for reading the TPCA web tables.

The fixtures hold rows copied verbatim from the cached pages of
tablasperuanas.ins.gob.pe: A1, A2, F73 (foods) and SE1 A, SE1 B, SS335 (prepared).
"""

from pathlib import Path

import pytest

from pipeline.parse_tpca import note_origin, parse_page, parse_value, split_note

FIXTURES = Path(__file__).parent / "fixtures"
FOOD_KEYS = {
    "energy_kcal", "ENERC_KJ", "WATER", "protein_g", "fat_g", "carbs_total_g",
    "carbs_avail_g", "fiber_g", "ASH", "CA", "P", "ZN", "FE", "sodium_mg", "K",
    "CARTBQ", "VITA", "THIA", "RIBF", "NIA", "VITC", "ACIDO_FOLICO",
}  # fmt: skip


def read_fixture(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8")


@pytest.mark.parametrize(
    ("text", "unit", "expected"),
    [
        ("351kcal", "kcal", 351.0),
        ("1469KJ", "kJ", 1469.0),
        ("9.20g", "g", 9.2),
        ("57μg", "µg", 57.0),  # Greek mu
        ("57µg", "µg", 57.0),  # micro sign
        ("0.00mg", "mg", 0.0),  # zero is a real value, not missing
        ("-1mg", "mg", None),
        ("-1.00g", "g", None),
        ("-1μg", "µg", None),
    ],
)
def test_parse_value(text, unit, expected):
    assert parse_value(text, unit) == expected


@pytest.mark.parametrize(("text", "unit"), [("9.20g", "mg"), ("", "g"), ("abc", "g"), ("9.2", "g")])
def test_parse_value_rejects_unexpected_text(text, unit):
    with pytest.raises(ValueError):
        parse_value(text, unit)


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("Kiwicha, achita o achis o amaranto", ("Kiwicha, achita o achis o amaranto", None)),
        ("Codorniz, carne cocida de **", ("Codorniz, carne cocida de", "**")),
        (
            "Ají de gallina con papa blanca más arroz*",
            ("Ají de gallina con papa blanca más arroz", "*"),
        ),
    ],
)
def test_split_note(name, expected):
    assert split_note(name) == expected


def test_note_origin_depends_on_the_list():
    assert note_origin("alimentos", "*") == "Tabla INCAP 2012"
    assert note_origin("alimentos", "**") == "Tabla Boliviana 2005"
    assert note_origin("alimentos", "***") == "Tabla Uruguaya"
    assert note_origin("alimentos", "****") == "FAO"
    assert note_origin("preparados", "*") == "Información proveniente de análisis químico"
    with pytest.raises(KeyError):
        note_origin("preparados", "**")


def test_parse_foods_page():
    rows = parse_page(read_fixture("tpca-alimentos-sample.html"), "alimentos")

    assert [row.code for row in rows] == ["A1", "A2", "F73"]
    a1, a2, f73 = rows
    assert set(a1.values) == FOOD_KEYS
    assert a1.name == "Kiwicha, achita o achis o amaranto"
    assert a1.group == "CEREALES Y DERIVADOS"
    assert a1.stratum is None
    assert a1.note is None
    assert a1.values["energy_kcal"] == 351.0
    assert a1.values["ENERC_KJ"] == 1469.0
    assert a1.values["protein_g"] == 12.8
    assert a1.values["fat_g"] == 6.6
    assert a1.values["carbs_total_g"] == 69.1
    assert a1.values["carbs_avail_g"] == 59.8
    assert a1.values["fiber_g"] == 9.3
    assert a1.values["sodium_mg"] is None
    assert a1.values["CARTBQ"] == 57.0
    assert a1.values["VITA"] == 10.0
    assert a1.values["ACIDO_FOLICO"] is None

    assert a2.values["carbs_avail_g"] is None
    assert a2.values["fiber_g"] is None
    assert a2.values["sodium_mg"] == 18.0
    assert a2.values["VITA"] == 0.0

    assert f73.name == "Codorniz, carne cocida de"
    assert f73.note == "**"
    assert f73.group == "CARNES Y DERIVADOS"


def test_parse_prepared_page():
    rows = parse_page(read_fixture("tpca-preparados-sample.html"), "preparados")

    assert [(row.code, row.stratum) for row in rows] == [("SE1", "A"), ("SE1", "B"), ("SS335", None)]
    se1_a, se1_b, ss335 = rows
    assert set(se1_a.values) == FOOD_KEYS - {"CARTBQ"}
    assert se1_a.group is None
    assert se1_a.name == se1_b.name == "Aguadito de pollo"
    assert se1_a.values["energy_kcal"] == 38.0
    assert se1_b.values["energy_kcal"] == 43.0
    assert se1_b.values["sodium_mg"] == 233.0

    assert ss335.name == "Ají de gallina con papa blanca más arroz"
    assert ss335.note == "*"
    assert ss335.values["energy_kcal"] == 111.0
    assert ss335.values["carbs_avail_g"] is None
    assert ss335.values["CA"] is None


def test_parse_page_rejects_an_unknown_column():
    html = read_fixture("tpca-alimentos-sample.html").replace(
        "view-field-zinc-zn-table-column", "view-field-something-new-table-column"
    )
    with pytest.raises(ValueError, match="something-new"):
        parse_page(html, "alimentos")
