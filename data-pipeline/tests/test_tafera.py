"""Tests for reading TAFERA 2016 tables I and II from the PDF layout (docs/02 §3).

The pages here are synthetic: characters placed where the PDF puts them, one rule per
test. test_tafera_pdf.py checks the real PDF against the rows the owner verified.
"""

from pipeline.tafera import Box, Char, PageLayout, build_words, parse_table1, parse_table2

WIDTH = 0.45  # character width per point of font size


def text(s: str, x: float, top: float, size: float = 7.0, upright: bool = True) -> list[Char]:
    """Characters of s from x, with spaces as their own characters, like the PDF."""
    chars = []
    for letter in s:
        width = WIDTH * size
        chars.append(Char(letter, x, x + width, top, top + size, size, upright))
        x += width
    return chars


def words_of(chars: list[Char]) -> list[tuple[str, float]]:
    return [(w.text, round(w.top, 1)) for w in build_words(chars)]


# --- build_words ---


def test_words_split_on_spaces_and_keep_close_lines_apart_whatever_the_order():
    # Two lines of a name cell only 6 points apart, characters given interleaved.
    first = text("Fideo, canuto", 77, 250.2)
    second = text("pequeño*", 83, 256.5)
    mixed = [c for pair in zip(first, second) for c in pair] + first[len(second) :]
    assert words_of(mixed) == [
        ("Fideo,", 250.2),
        ("canuto", 250.2),
        ("pequeño*", 256.5),
    ]


def test_a_superscript_is_its_own_word():
    chars = text("25", 220, 175.9) + text("2", 220 + 2 * 7 * WIDTH, 175.1, size=3.5)
    words = build_words(chars)
    assert [(w.text, w.size) for w in words] == [("25", 7.0), ("2", 3.5)]


def test_rotated_text_is_left_out():
    chars = text("Arroz", 80, 120) + text("SELAEREC", 66, 160, upright=False)
    assert words_of(chars) == [("Arroz", 120)]


# --- Table I ---

TABLE1_HEADER = (
    text("COD.", 59, 92)
    + text("ALIMENTO", 80, 92)
    + text("UNIDAD DE CONSUMO", 121, 92)
    + text("Bruto", 197, 94)
    + text("Neto", 224, 94)
    + text("Energía", 249, 94)
    + text("Proteínas", 276.6, 94)
    + text("comestible", 544.3, 94.7)
)
FOOD_COLUMN = Box(75.6, 113.5, 108.0, 380.0)


def table1_page(chars: list[Char], separators: tuple[float, ...] = (), page: int = 13) -> PageLayout:
    lines = [Box(57.0, 573.0, top, top) for top in separators]
    return PageLayout(page, TABLE1_HEADER + chars, [FOOD_COLUMN], lines)


def row(
    code: str,
    top: float,
    unit: str | None,
    net: str,
    bruto: str = "-",
    kcal: str = "10",
    edible: str = "100",
) -> list[Char]:
    chars = text(code, 61.9, top) + text(bruto, 198.4, top) + text(net, 221.5, top)
    chars += text(kcal, 253.6, top) + text(edible, 553.2, top)
    if unit is not None:
        chars += text(unit, 127.3, top)
    return chars


def test_reads_each_row_with_its_food_unit_and_net_grams():
    chars = (
        text("Arroz", 88, 230)
        + text("blanco", 86, 237)
        + row("1-1", 112.3, "Taza de acero al ras", "203,8")
        + row("1-2", 126.5, "Cucharada llena", "14,7")
    )
    rows = parse_table1(table1_page(chars))
    assert [(r.page, r.code, r.food, r.unit, r.net_g, r.from_1985) for r in rows] == [
        (13, "1-1", "Arroz blanco", "Taza de acero al ras", 203.8, False),
        (13, "1-2", "Arroz blanco", "Cucharada llena", 14.7, False),
    ]


def test_foods_are_split_by_the_lines_between_their_blocks():
    chars = (
        text("Almeja", 84, 120)
        + row("5-1", 112.3, "Unidad pequeña", "13,4")
        + row("5-2", 126.5, "Unidad grande", "33")
        + text("Atún", 88, 160)
        + row("5-3", 154.0, "Cucharadita llena", "5,6")
    )
    rows = parse_table1(table1_page(chars, separators=(140.0,)))
    assert [(r.code, r.food) for r in rows] == [("5-1", "Almeja"), ("5-2", "Almeja"), ("5-3", "Atún")]


def test_a_merged_unit_cell_belongs_to_both_rows_and_marks_are_kept_apart():
    # Ciruela peruana: one "Unidad pequeña" for two net weights, the first with note ε.
    chars = (
        text("Ciruela", 84, 190)
        + row("3-6", 182.0, None, "8,2", bruto="")
        + text("ε", 221.5 + 3 * 7 * WIDTH, 181.0, size=4.5)
        + text("Unidad pequeña", 130.2, 188.0)
        + text("11,5", 194.0, 188.2)
        + row("3-7", 196.1, None, "7,3", bruto="")
    )
    rows = parse_table1(table1_page(chars))
    assert [(r.code, r.unit, r.net_g, r.net_marks) for r in rows] == [
        ("3-6", "Unidad pequeña", 8.2, "ε"),
        ("3-7", "Unidad pequeña", 7.3, ""),
    ]


def test_net_grams_written_with_a_point_are_decimals():
    chars = text("Cocona", 84, 120) + row("3-18", 112.3, "Unidad pequeña", "160.5")
    assert parse_table1(table1_page(chars))[0].net_g == 160.5


def test_a_net_value_that_is_not_reported_has_no_grams():
    chars = text("Pollo", 84, 120) + row("6-89", 112.3, "Unidad", ".")
    assert parse_table1(table1_page(chars))[0].net_g is None


def test_a_unit_continues_on_its_next_line_only_when_it_starts_in_lowercase_or_a_parenthesis():
    chars = (
        text("Maíz", 84, 140)
        + row("1-13", 112.3, None, "30,2")
        + text("Puño", 127.3, 108.9)
        + text("(L:16,7 cm)", 117.0, 115.7)
        + row("1-14", 126.5, None, "64,4")
        + text("Puñado", 127.3, 123.1)
        + text("(L:16,7 cm)", 117.0, 129.9)
        + row("1-15", 140.7, None, "246,8")
        + text("Taza de fierro", 121.4, 136.3)
        + text("enlozado llena", 130.0, 144.9)
    )
    rows = parse_table1(table1_page(chars))
    assert [(r.code, r.unit) for r in rows] == [
        ("1-13", "Puño (L:16,7 cm)"),
        ("1-14", "Puñado (L:16,7 cm)"),
        ("1-15", "Taza de fierro enlozado llena"),
    ]


def test_a_code_glued_to_the_text_beside_it_still_counts():
    chars = text("Pan", 84, 120) + text("1-137de", 61.9, 112.3) + text("Unidad mediana", 127.3, 112.3)
    chars += text("-", 198.4, 112.3) + text("30,7", 221.5, 112.3)
    rows = parse_table1(table1_page(chars))
    assert [(r.code, r.food, r.net_g) for r in rows] == [("1-137", "Pan", 30.7)]


def test_an_asterisk_in_the_food_or_the_unit_marks_data_from_1985():
    chars = (
        text("Acelga*", 84, 120)
        + row("2-1", 112.3, "Hoja mediana", "12,0")
        + text("Arroz", 88, 160)
        + row("1-17", 154.0, "Porción pequeña*", "60,0")
    )
    rows = parse_table1(table1_page(chars, separators=(140.0,)))
    assert [(r.food, r.unit, r.from_1985) for r in rows] == [
        ("Acelga", "Hoja mediana", True),
        ("Arroz", "Porción pequeña", True),
    ]


def test_names_keep_their_notes_apart_and_join_hyphenated_words():
    chars = (
        text("Pan integral", 77, 110)
        + text("super-", 84, 117)
        + text("mercados", 81, 124)
        + text("a", 108, 123, size=3.5)
        + row("1-133", 112.3, "Unidad mediana", "63,8")
    )
    rows = parse_table1(table1_page(chars))
    assert [(r.food, r.food_marks) for r in rows] == [("Pan integral supermercados", "a")]


# --- Table II ---


def table2_header(x: float, top: float = 94.8) -> list[Char]:
    """GRUPO, ALIMENTO, TIPO DE COCCIÓN and FACTOR DE / CONVERSIÓN, from the left edge x."""
    return (
        text("GRUPO", x, top)
        + text("ALIMENTO", x + 45, top)
        + text("TIPO DE COCCIÓN", x + 120, top + 0.6)
        + text("FACTOR DE", x + 190, top - 4.6)
        + text("CONVERSIÓN", x + 188, top + 4.6)
    )


def factor_row(x: float, top: float, food: str, method: str, factor: str) -> list[Char]:
    return text(food, x + 40, top) + text(method, x + 125, top) + text(factor, x + 200, top)


def test_reads_two_tables_side_by_side():
    chars = (
        table2_header(58)
        + table2_header(318)
        + factor_row(58, 111.2, "Arroz blanco corriente", "Sancochado", "0,51")
        + factor_row(318, 111.2, "Maíz*", "Tostado c/aceite", "0,93")
        + factor_row(58, 123.2, "Kiwicha", "Tostado", "1,16")
    )
    rows = parse_table2(PageLayout(76, chars, [], []))
    assert [(r.page, r.group, r.food, r.method, r.factor, r.from_1985) for r in rows] == [
        (76, "", "Arroz blanco corriente", "Sancochado", 0.51, False),
        (76, "", "Kiwicha", "Tostado", 1.16, False),
        (76, "", "Maíz", "Tostado c/aceite", 0.93, True),
    ]


def test_a_title_in_capitals_names_the_group_of_the_rows_below():
    chars = (
        table2_header(58)
        + text("POLLO", 175, 111.6)
        + factor_row(58, 124.3, "Ala", "Sancochado", "1,18")
        + text("HUEVO DE GALLINA", 160, 136.3)
        + factor_row(58, 148.3, "Clara", "Frito", "1,04")
    )
    rows = parse_table2(PageLayout(80, chars, [], []))
    assert [(r.group, r.food, r.factor) for r in rows] == [
        ("POLLO", "Ala", 1.18),
        ("HUEVO DE GALLINA", "Clara", 1.04),
    ]


def test_a_table_ends_where_the_next_one_starts_below_it():
    chars = (
        table2_header(188, top=107.4)
        + text("HUEVO DE CODORNIZ", 296, 124.1)
        + factor_row(188, 136.2, "Entero", "Sancochado", "1,04")
        + table2_header(188, top=260.7)
        + factor_row(188, 277.5, "Maní*", "Tostado", "1,11")
    )
    rows = parse_table2(PageLayout(82, chars, [], []))
    assert [(r.group, r.food, r.factor) for r in rows] == [
        ("HUEVO DE CODORNIZ", "Entero", 1.04),
        ("", "Maní", 1.11),
    ]


def test_notes_below_the_rows_are_not_rows_nor_titles():
    chars = (
        table2_header(58)
        + factor_row(58, 111.2, "Almeja", "Sancochado", "1,98")
        + text("ω", 58 + 40 + 6 * 7 * WIDTH, 110.4, size=3.5)
        + text("ω: Para éste factor se consideró la bolsa digestiva (CENAN/INS).", 60, 380)
    )
    rows = parse_table2(PageLayout(79, chars, [], []))
    assert [(r.group, r.food, r.food_marks, r.factor) for r in rows] == [("", "Almeja", "ω", 1.98)]


def test_a_hyphen_joins_only_a_word_cut_at_the_end_of_a_line():
    chars = text("Ala - brazuelo", 77, 110) + row("6-80", 112.3, "Unidad", "20,0")
    assert parse_table1(table1_page(chars))[0].food == "Ala - brazuelo"


def test_unit_notes_are_kept_and_only_stray_quotes_are_dropped():
    chars = (
        text("Naranja", 84, 120)
        + row("3-108", 112.3, "Unidad pequeña", "155,9(a)")
        + text("Æ", 127.3 + 15 * 7 * WIDTH, 111.5, size=3.5)
        + row("1-140", 126.5, '"Tajada (9,7 cm)”', "40,0")
        + row("3-68", 140.7, 'Tajada "tapa"', "12,0")
    )
    rows = parse_table1(table1_page(chars))
    assert [(r.unit, r.unit_marks, r.net_g, r.net_marks) for r in rows] == [
        ("Unidad pequeña", "Æ", 155.9, "(a)"),
        ("Tajada (9,7 cm)", "", 40.0, ""),
        ("Tajada «tapa»", "", 12.0, ""),
    ]


def test_reads_the_printed_energy_of_each_measure():
    chars = text("Arroz", 88, 120) + row("1-1", 112.3, "Taza de acero al ras", "203,8", kcal="731")
    assert parse_table1(table1_page(chars))[0].kcal == 731


def test_a_unit_cell_never_crosses_into_the_next_food():
    # Cocona: "Unidad grande" spans 3-24 to 3-26; Fresa's unit is as close to 3-26.
    chars = (
        text("Cocona", 84, 130)
        + row("3-24", 112.3, None, "267,1")
        + row("3-25", 126.5, "Unidad grande", "238,7")
        + row("3-26", 140.7, None, "162,2")
        + text("Fresa", 88, 170)
        + row("3-27", 154.9, "Unidad pequeña", "6,9")
    )
    rows = parse_table1(table1_page(chars, separators=(147.8,)))
    assert [(r.code, r.food, r.unit) for r in rows] == [
        ("3-24", "Cocona", "Unidad grande"),
        ("3-25", "Cocona", "Unidad grande"),
        ("3-26", "Cocona", "Unidad grande"),
        ("3-27", "Fresa", "Unidad pequeña"),
    ]


def test_a_small_asterisk_is_also_data_from_1985_and_spaces_are_tidied():
    chars = (
        text("Pan serrano ", 79, 111)
        + text(" (cebada)", 80, 118)
        + text("Mayonesa", 84, 140)
        + text("*π", 84 + 8 * 7 * WIDTH, 139.4, size=3.5)
        + row("1-140", 112.3, "Unidad", "40,0")
        + row("10-1", 140.7, "Cucharada llena", "13,0")
    )
    rows = parse_table1(table1_page(chars, separators=(130.0,)))
    assert [(r.food, r.food_marks, r.from_1985) for r in rows] == [
        ("Pan serrano (cebada)", "", False),
        ("Mayonesa", "π", True),
    ]


def test_reads_the_gross_weight_and_the_edible_share_when_the_row_has_one_of_each():
    chars = (
        text("Papa", 88, 140)
        + row("12-52", 112.3, "Unidad mediana", "197,7", bruto="230,0", edible="86")
        + row("12-50", 126.5, "Taza de acero llena de cubitos", "166,6")
        # Pollo: two gross weights and shares, with and without skin (d, e), one above the other.
        + row("6-77", 140.7, "Unidad pequeña", "12,3", bruto="", edible="")
        + text("43,2", 194.0, 137.0)
        + text("37,9", 194.0, 144.0)
        + text("29", 553.2, 137.0)
        + text("33", 553.2, 144.0)
    )
    rows = parse_table1(table1_page(chars))
    assert [(r.code, r.gross_g, r.edible_pct) for r in rows] == [
        ("12-52", 230.0, 86.0),
        ("12-50", None, 100.0),
        ("6-77", None, None),
    ]
