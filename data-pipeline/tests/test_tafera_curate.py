"""Tests for turning the extracted TAFERA tables into servings and cooking factors.

curated/tafera_map.csv gives each TAFERA food its TPCA food (or none),
tafera_variants.csv names the forms a note tells apart (with or without peel), and
tafera_rows.csv leaves out or moves single rows. Nothing here reads the PDF.
"""

import csv

import pytest

from pipeline.tafera_curate import build_factors, build_servings, load_rules, write_servings


def write(path, header, rows):
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(header)
        writer.writerows(rows)
    return path


TABLE1 = ["page", "code", "food", "food_notes", "unit", "unit_notes", "net_g", "net_notes", "kcal", "from_1985"]
TABLE2 = ["page", "group", "food", "food_notes", "method", "factor", "from_1985"]
MAP = ["table", "group", "tafera_food", "source_id", "qualifier", "note", "source"]
VARIANTS = ["table", "tafera_food", "mark", "variant", "source_id", "note", "source"]
ROWS = ["page", "code", "action", "source_id", "note", "source"]
OK = "Aprobado por el dueño"


@pytest.fixture
def curated(tmp_path):
    def make(map_rows, variant_rows=(), row_rows=()):
        write(tmp_path / "tafera_map.csv", MAP, map_rows)
        write(tmp_path / "tafera_variants.csv", VARIANTS, variant_rows)
        write(tmp_path / "tafera_rows.csv", ROWS, row_rows)
        return load_rules(tmp_path)

    return make


def table1(tmp_path, rows):
    return write(tmp_path / "tafera_table1.csv", TABLE1, rows)


def test_servings_take_the_net_grams_the_unit_and_the_page(tmp_path, curated):
    rules = curated([["I", "", "Arroz blanco corriente", "A3", "", "", OK]])
    rows = [
        [13, "1-1", "Arroz blanco corriente", "", "Taza de acero al ras", "", 203.8, "", 731, 0],
        [13, "1-17", "Arroz blanco corriente", "", "Porción pequeña", "", 60, "", 215, 1],
    ]
    servings = build_servings(table1(tmp_path, rows), rules)
    assert [(s.source_id, s.label, s.grams, s.is_default, s.source) for s in servings] == [
        ("A3", "Taza de acero al ras", 203.8, False, "TAFERA 2016, tabla I, p. 13, 1-1"),
        ("A3", "Porción pequeña", 60.0, False, "TAFERA 2016, tabla I, p. 13, 1-17; dato de 1985"),
    ]


def test_a_food_without_a_tpca_match_is_left_out_and_one_without_a_decision_stops(tmp_path, curated):
    rows = [[19, "1-118", "Pan baguetino", "α", "Unidad mediana", "", 36, "", 100, 0]]
    rules = curated([["I", "", "Pan baguetino", "", "", "Sin equivalente", OK]])
    assert build_servings(table1(tmp_path, rows), rules) == []
    with pytest.raises(ValueError, match="no decision"):
        build_servings(table1(tmp_path, rows), curated([]))


def test_a_qualifier_and_a_variant_go_in_the_label(tmp_path, curated):
    rules = curated(
        [["I", "", "Trucha pequeña", "E83", "trucha pequeña", "", OK]],
        [
            ["I", "Trucha pequeña", "1", "con cabeza y cola, sin espinas", "", "", OK],
            ["I", "Trucha pequeña", "2", "filete", "", "", OK],
        ],
    )
    rows = [
        [45, "5-80", "Trucha pequeña", "λ", "Unidad", "", 171.4, "1", 190, 0],
        [45, "5-81", "Trucha pequeña", "λ", "Unidad", "", 146.2, "2", 162, 0],
    ]
    assert [s.label for s in build_servings(table1(tmp_path, rows), rules)] == [
        "Unidad (trucha pequeña), con cabeza y cola, sin espinas",
        "Unidad (trucha pequeña), filete",
    ]


def test_a_variant_may_go_to_another_food_or_be_left_out(tmp_path, curated):
    rules = curated(
        [["I", "", "Granadilla", "C20", "", "", OK]],
        [
            ["I", "Granadilla", "Θ1", "pulpa con pepas", "", "", OK],
            ["I", "Granadilla", "Θ2", "jugo colado", "C108", "", OK],
            ["I", "Granadilla", "ε", "", "", "Nota sin definición en el PDF", OK],
        ],
    )
    rows = [
        [31, "3-33", "Granadilla", "Θ", "Unidad pequeña", "", 49.8, "Θ1", "", 0],
        [31, "3-34", "Granadilla", "Θ", "Unidad pequeña", "", 26.9, "Θ2", 14, 0],
        [31, "3-35", "Granadilla", "Θ", "Unidad mediana", "", 60, "ε", "", 0],
    ]
    assert [(s.source_id, s.label) for s in build_servings(table1(tmp_path, rows), rules)] == [
        ("C20", "Unidad pequeña, pulpa con pepas"),
        ("C108", "Unidad pequeña, jugo colado"),
    ]


def test_a_note_that_tells_rows_apart_needs_a_decision(tmp_path, curated):
    rules = curated([["I", "", "Higo fresco", "C27", "", "", OK]])
    rows = [
        [32, "3-43", "Higo fresco", "", "Unidad pequeña", "", 22.1, "δ", "", 0],
        [32, "3-44", "Higo fresco", "", "Unidad pequeña", "", 18.3, "", 14, 0],
    ]
    with pytest.raises(ValueError, match="δ"):
        build_servings(table1(tmp_path, rows), rules)


def test_single_rows_can_be_left_out_or_moved(tmp_path, curated):
    rules = curated(
        [["I", "", "Leche fresca de vaca", "G11", "", "", OK], ["I", "", "Coco", "C14", "", "", OK]],
        row_rows=[
            [57, "7-6", "skip", "", "Sus kcal son las de la leche evaporada", OK],
            [30, "3-14", "move", "C15", "Agua de coco", OK],
        ],
    )
    rows = [
        [57, "7-6", "Leche fresca de vaca", "", "Cucharada llena", "", 8.6, "", 11, 0],
        [57, "7-7", "Leche fresca de vaca", "", "Taza de loza al ras", "", 359.8, "", 227, 0],
        [30, "3-14", "Coco", "", "Agua de coco de unidad mediana", "", 496.1, "", 69, 0],
    ]
    assert [(s.source_id, s.label) for s in build_servings(table1(tmp_path, rows), rules)] == [
        ("G11", "Taza de loza al ras"),
        ("C15", "Agua de coco de unidad mediana"),
    ]


def test_two_servings_with_the_same_label_for_one_food_stop_the_build(tmp_path, curated):
    rules = curated([["I", "", "Trigo, harina de", "A63", "", "", OK]])
    rows = [
        [22, "1-165", "Trigo, harina de", "", "Taza de acero al ras", "", 160.5, "", 568, 0],
        [22, "1-173", "Trigo, harina de", "", "Taza de acero al ras", "", 194.5, "", 652, 0],
    ]
    with pytest.raises(ValueError, match="1-165.*1-173"):
        build_servings(table1(tmp_path, rows), rules)


def test_rules_still_pending_approval_stop_the_build(tmp_path, curated):
    with pytest.raises(ValueError, match="pending"):
        curated([["I", "", "Arroz blanco corriente", "A3", "", "", "Propuesta, pendiente de aprobación"]])


def test_factors_name_the_method_with_the_qualifier_and_keep_their_page(tmp_path, curated):
    rules = curated(
        [
            ["II", "RES", "Carne", "F35", "", "", OK],
            ["II", "", "Betarraga, rodajas", "U31", "en rodajas", "", OK],
            ["II", "POLLO", "Ala", "", "", "Pieza con hueso", OK],
        ]
    )
    rows = [
        [80, "RES", "Carne", "", "Sancochado", 1.83, 0],
        [80, "RES", "Carne", "", "Guisada", 1.4, 1],
        [83, "", "Betarraga, rodajas", "", "Sancochado", 1.09, 0],
        [80, "POLLO", "Ala", "", "Frito", 1.58, 0],
    ]
    path = write(tmp_path / "tafera_table2.csv", TABLE2, rows)
    assert [(f.source_id, f.method, f.cooked_to_raw_factor, f.source) for f in build_factors(path, rules)] == [
        ("F35", "Sancochado", 1.83, "TAFERA 2016, tabla II, p. 80"),
        ("F35", "Guisada", 1.4, "TAFERA 2016, tabla II, p. 80; dato de 1985"),
        ("U31", "Sancochado (en rodajas)", 1.09, "TAFERA 2016, tabla II, p. 83"),
    ]


def test_writing_servings_keeps_the_rows_entered_by_hand(tmp_path, curated):
    path = write(
        tmp_path / "servings.csv",
        ["source_id", "label", "grams", "is_default", "source"],
        [
            ["A3", "Mi plato", "250", "0", "Balanza del dueño"],
            ["A3", "Taza vieja", "200", "0", "TAFERA 2016, tabla I, p. 13, 1-1"],
        ],
    )
    rules = curated([["I", "", "Arroz blanco corriente", "A3", "", "", OK]])
    rows = [[13, "1-1", "Arroz blanco corriente", "", "Taza de acero al ras", "", 203.8, "", 731, 0]]
    write_servings(path, build_servings(table1(tmp_path, rows), rules))
    with path.open(encoding="utf-8", newline="") as file:
        assert list(csv.reader(file)) == [
            ["source_id", "label", "grams", "is_default", "source"],
            ["A3", "Mi plato", "250", "0", "Balanza del dueño"],
            ["A3", "Taza de acero al ras", "203.8", "0", "TAFERA 2016, tabla I, p. 13, 1-1"],
        ]
