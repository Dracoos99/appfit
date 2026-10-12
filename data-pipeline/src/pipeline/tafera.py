"""Read tables I and II of TAFERA 2016 from the layout of its PDF (docs/02 §3).

Table I gives household measures with their net grams; table II gives cooked-to-raw
factors. Nothing is estimated: every value is the number printed in the PDF, read by
its position. The rules come from the PDF itself:

- Words are built from the characters, one line at a time. pdfplumber's own words mix
  two lines of a name cell that are only 6 points apart.
- A smaller font marks a note (ε, µ1, Θ2, 1, 2): it never belongs to a number.
- In table I the code anchors each row. The food is the name in the block of the food
  column that holds the row, and the blocks are split by the lines between foods. A unit
  cell may span two rows (one unit, two net weights) or wrap onto lines that start in
  lowercase or with a parenthesis.
- In table II the columns come from the headers of each table. A page holds one or two
  tables side by side, or two stacked; a title in capitals (POLLO, RES) names the group
  of the rows below it.
- An asterisk marks data that TAFERA 2016 took from its 1985 edition.
"""

import hashlib
import re
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

# The 2nd edition, December 2016, in the INS repository (handle 20.500.14196/989). The
# copy at lamejorreceta.ins.gob.pe drops the connection; this one carries an MD5 that
# the repository publishes, so a different file never goes unnoticed.
TAFERA_URL = (
    "https://repositorio.ins.gob.pe/server/api/core/bitstreams/"
    "460131d7-ec07-436e-a443-0c7f65bf7113/content"
)
TAFERA_MD5 = "2d45421340af0e4fecbbe19a77652449"
PDF_CACHE_NAME = "tafera/tafera-2016.pdf"

TABLE1_PAGES = range(13, 74)
TABLE2_PAGES = range(75, 84)
# Entries per table, as docs/02 §3 counts them from the PDF.
TABLE1_ROWS = 1027
TABLE2_ROWS = 228

SMALL_FONT = 5.0  # notes are 3.5 or 4.5 points; the table text is 7
_CODE = re.compile(r"^(\d+-\d+)")
_NUMBER = re.compile(r"^(\d+(?:[.,]\d+)?)(.*)$")
_FACTOR = re.compile(r"^\d+,\d+$")


@dataclass(frozen=True)
class Char:
    text: str
    x0: float
    x1: float
    top: float
    bottom: float
    size: float
    upright: bool = True


@dataclass(frozen=True)
class Box:
    x0: float
    x1: float
    top: float
    bottom: float


@dataclass(frozen=True)
class Word:
    text: str
    x0: float
    x1: float
    top: float
    bottom: float
    size: float

    @property
    def center(self) -> float:
        return (self.x0 + self.x1) / 2

    @property
    def small(self) -> bool:
        return self.size < SMALL_FONT


@dataclass(frozen=True)
class PageLayout:
    page: int
    chars: list[Char]
    rects: list[Box]
    lines: list[Box]


@dataclass(frozen=True)
class ServingRow:
    page: int
    code: str
    food: str
    food_marks: str
    unit: str
    unit_marks: str
    net_g: float | None
    net_marks: str
    # Energy printed for the measure, only to check that the row belongs to its food.
    kcal: float | None
    # Gross weight and edible share, when the row has a single one of each ("-": none).
    gross_g: float | None
    edible_pct: float | None
    from_1985: bool


@dataclass(frozen=True)
class FactorRow:
    page: int
    group: str
    food: str
    food_marks: str
    method: str
    factor: float
    from_1985: bool


def build_words(chars: Iterable[Char]) -> list[Word]:
    """Words in reading order: split on spaces, gaps and changes of font size."""
    lines: list[list[Char]] = []
    for char in sorted((c for c in chars if c.upright), key=lambda c: (c.top, c.x0)):
        if lines and abs(char.top - lines[-1][0].top) <= 1.5:
            lines[-1].append(char)
        else:
            lines.append([char])
    words = []
    for line in lines:
        current: list[Char] = []
        for char in sorted(line, key=lambda c: c.x0):
            if current and (
                char.text.isspace()
                or char.x0 - current[-1].x1 > 0.8
                or abs(char.size - current[-1].size) > 1
            ):
                words.append(_word(current))
                current = []
            if not char.text.isspace():
                current.append(char)
        if current:
            words.append(_word(current))
    return words


def _word(chars: list[Char]) -> Word:
    return Word(
        "".join(c.text for c in chars),
        min(c.x0 for c in chars),
        max(c.x1 for c in chars),
        min(c.top for c in chars),
        max(c.bottom for c in chars),
        chars[0].size,
    )


def _lines(words: Iterable[Word]) -> list[list[Word]]:
    """Words grouped by line, top to bottom, each line left to right."""
    lines: list[list[Word]] = []
    for word in sorted(words, key=lambda w: (w.top, w.x0)):
        if lines and abs(word.top - lines[-1][0].top) <= 1.5:
            lines[-1].append(word)
        else:
            lines.append([word])
    return [sorted(line, key=lambda w: w.x0) for line in lines]


def _join_name(words: list[Word]) -> tuple[str, str, bool]:
    """Name, notes in a small font and whether it had an asterisk."""
    parts: list[str] = []
    marks: list[str] = []
    cut = False  # the last part is a word cut with a hyphen at the end of its line
    for line in _lines(words):
        normal = [w for w in line if not w.small]
        marks += [w.text for w in line if w.small]
        for i, word in enumerate(normal):
            if cut and i == 0 and word.text[:1].islower():
                parts[-1] = parts[-1][:-1] + word.text
            else:
                parts.append(word.text)
            cut = False
        cut = bool(parts) and len(parts[-1]) > 1 and parts[-1].endswith("-")
    name = " ".join(parts)
    notes = "".join(marks)
    star = "*" in name or "*" in notes
    return " ".join(name.replace("*", "").split()), notes.replace("*", ""), star


def _header(words: list[Word], text: str, below: float = 120) -> Word:
    """The leftmost header with this text ("VALOR NUTRICIONAL DEL ALIMENTO" comes later)."""
    found = [w for w in words if w.text == text and w.top < below]
    if not found:
        raise ValueError(f"header {text!r} not found")
    return min(found, key=lambda w: w.x0)


# --- Table I ---


def parse_table1(layout: PageLayout) -> list[ServingRow]:
    words = build_words(layout.chars)
    name_header = _header(words, "ALIMENTO")
    bruto, neto, energy, protein, edible = (
        _header(words, h) for h in ("Bruto", "Neto", "Energía", "Proteínas", "comestible")
    )
    column = next(
        r for r in layout.rects
        if r.x0 <= name_header.center <= r.x1 and r.x1 - r.x0 < 60 and r.bottom - r.top > 10
    )
    unit_x = (column.x1, bruto.x0 - 4)
    net_x = ((bruto.x1 + neto.x0) / 2, (neto.x1 + energy.x0) / 2)
    kcal_x = (net_x[1], (energy.x1 + protein.x0) / 2)
    gross_x = (unit_x[1], net_x[0])
    edible_x = (edible.x0 - 8, float("inf"))
    inside = [w for w in words if column.top - 1 <= w.top <= column.bottom + 1]

    separators = sorted(
        line.top for line in layout.lines
        if line.x1 - line.x0 > 300 and column.top + 1 < line.top < column.bottom - 1
    )
    bounds = [column.top, *separators, column.bottom]
    blocks = []
    for top, bottom in zip(bounds, bounds[1:]):
        name_words = [
            w for w in inside
            if column.x0 <= w.center <= column.x1 and top <= (w.top + w.bottom) / 2 < bottom
        ]
        blocks.append((top, bottom, _join_name(name_words)))

    codes = sorted(
        (w for w in inside if w.x0 < column.x0 and _CODE.match(w.text)), key=lambda w: w.top
    )
    cells = _unit_cells([w for w in inside if unit_x[0] <= w.center < unit_x[1]])
    rows = []
    for i, code in enumerate(codes):
        top = (codes[i - 1].top + code.top) / 2 if i else code.top - 8
        bottom = (code.top + codes[i + 1].top) / 2 if i + 1 < len(codes) else code.top + 8
        band = [w for w in inside if top <= (w.top + w.bottom) / 2 < bottom]
        net_g, net_marks = _number([w for w in band if net_x[0] <= w.center < net_x[1]])
        kcal, _kcal_marks = _number([w for w in band if kcal_x[0] <= w.center < kcal_x[1]])
        gross_g = _single([w for w in band if gross_x[0] <= w.center < gross_x[1]])
        edible_pct = _single([w for w in band if edible_x[0] <= w.center < edible_x[1]])
        b_top, b_bottom, (food, food_marks, food_star) = next(
            (block for block in blocks if block[0] <= code.top + 3 < block[1]),
            (column.top, column.bottom, ("", "", False)),
        )
        # A unit cell never crosses into the next food.
        unit, unit_marks = _nearest_cell(
            [cell for cell in cells if b_top <= cell[0] + 3 < b_bottom], code.top
        )
        rows.append(
            ServingRow(
                page=layout.page,
                code=_CODE.match(code.text).group(1),
                food=food,
                food_marks=food_marks,
                unit=unit.replace("*", "").strip(),
                unit_marks=unit_marks,
                net_g=net_g,
                net_marks=net_marks,
                kcal=kcal,
                gross_g=gross_g,
                edible_pct=edible_pct,
                from_1985=food_star or "*" in unit,
            )
        )
    return rows


_QUOTES = "\"“”"


def _unit_cells(words: list[Word]) -> list[tuple[float, float, str, str]]:
    """Unit cells as (first line top, last line top, text, notes)."""
    cells: list[list] = []
    for line in _lines(words):
        text = " ".join(w.text for w in line if not w.small).strip()
        marks = "".join(w.text for w in line if w.small)
        if not text.strip(_QUOTES):
            continue
        top = line[0].top
        if cells and top - cells[-1][1] <= 10 and (text[:1].islower() or text[:1] == "("):
            cells[-1][1] = top
            cells[-1][2] += " " + text
            cells[-1][3] += marks
        else:
            cells.append([top, top, text, marks])
    return [(first, last, _quoted(text), marks) for first, last, text, marks in cells]


def _quoted(text: str) -> str:
    """Quotes around a whole cell or left unpaired are stray; a pair inside becomes «»."""
    if text[:1] in _QUOTES and text[-1:] in _QUOTES:
        text = text[1:-1]
    if sum(text.count(q) for q in _QUOTES) % 2:
        text = "".join(c for c in text if c not in _QUOTES)
    opening = True
    out = []
    for c in text:
        if c in _QUOTES:
            out.append("«" if opening else "»")
            opening = not opening
        else:
            out.append(c)
    return "".join(out).strip()


def _nearest_cell(cells: list[tuple[float, float, str, str]], top: float) -> tuple[str, str]:
    def distance(cell):
        first, last, _text, _marks = cell
        if first - 1 <= top <= last + 1:
            return 0.0
        return min(abs(top - first), abs(top - last))

    if not cells:
        return "", ""
    _first, _last, text, marks = min(cells, key=distance)
    return text, marks


def _single(words: list[Word]) -> float | None:
    """The number of a cell that holds only one; None for "-", "." or several (d and e)."""
    numbers = [w for w in words if not w.small and re.match(r"^\d", w.text)]
    if len(numbers) != 1:
        return None
    value, _marks = _number(numbers)
    return value


def _number(words: list[Word]) -> tuple[float | None, str]:
    """The number in a cell and its notes: "8,2" + small "ε", "155,9(a)", "347 ,4"."""
    normal = "".join(w.text for w in sorted(words, key=lambda w: w.x0) if not w.small)
    marks = "".join(w.text for w in sorted(words, key=lambda w: w.x0) if w.small)
    match = _NUMBER.match(normal)
    if match is None:
        return None, (normal + marks).strip()
    return float(match.group(1).replace(",", ".")), (match.group(2) + marks).strip()


# --- Table II ---


@dataclass(frozen=True)
class _Table:
    top: float
    content_top: float
    x0: float
    x1: float
    name: float
    method: float
    factor: float


def _tables(words: list[Word]) -> list[_Table]:
    tables = []
    for tipo in (w for w in words if w.text == "TIPO"):
        def near(text, side):
            found = [
                w for w in words
                if w.text == text and abs(w.top - tipo.top) < 8 and side(w)
            ]
            return min(found, key=lambda w: abs(w.center - tipo.center), default=None)

        factor = near("FACTOR", lambda w: w.x0 > tipo.x1)
        name = near("ALIMENTO", lambda w: w.x1 < tipo.x0)
        group = near("GRUPO", lambda w: name is not None and w.x1 < name.x0)
        if factor is None or name is None or group is None:
            continue
        coccion = next(
            (w for w in words
             if w.text.startswith("COCCI") and abs(w.top - tipo.top) < 3 and 0 < w.x0 - tipo.x1 < 40),
            tipo,
        )
        conversion = next(
            (w for w in words
             if w.text.startswith("CONVERSI") and abs(w.center - factor.center) < 30
             and 0 <= w.top - factor.top < 14),
            factor,
        )
        tables.append(
            _Table(
                top=min(tipo.top, factor.top, group.top),
                content_top=max(tipo.bottom, conversion.bottom) + 1,
                x0=group.x1 + 2,
                x1=max(factor.x1, conversion.x1) + 12,
                name=name.center,
                method=(tipo.x0 + coccion.x1) / 2,
                factor=factor.center,
            )
        )
    return sorted(tables, key=lambda t: (t.x0, t.top))


def _is_title(line: list[Word]) -> bool:
    """A group title: mostly words in capitals (POLLO, LLAMA / ALPACA, HUEVO DE GALLINA)."""
    lettered = [w for w in line if not w.small and re.search(r"[^\W\d_]", w.text)]
    if not lettered or any(":" in w.text for w in line):
        return False
    upper = [w for w in lettered if w.text == w.text.upper()]
    return len(upper) * 2 >= len(lettered) and any(len(w.text) >= 3 for w in upper)


def parse_table2(layout: PageLayout) -> list[FactorRow]:
    words = build_words(layout.chars)
    tables = _tables(words)
    rows = []
    for table in tables:
        below = [
            t.top for t in tables
            if t.top > table.top + 5 and t.x0 < table.x1 and table.x0 < t.x1
        ]
        end = min(below, default=float("inf")) - 2
        inside = [
            w for w in words
            if table.x0 <= w.x0 and w.x1 <= table.x1 and table.content_top < w.top < end
        ]
        group = ""
        for line in _lines(inside):
            columns: dict[str, list[Word]] = {"name": [], "method": [], "factor": []}
            for word in line:
                nearest = min(columns, key=lambda c: abs(word.center - getattr(table, c)))
                columns[nearest].append(word)
            factor = " ".join(w.text for w in columns["factor"] if not w.small)
            if not _FACTOR.match(factor):
                if _is_title(line):
                    group = " ".join(w.text for w in line if w.text == w.text.upper() and not w.small)
                continue
            food, food_marks, star = _join_name(columns["name"])
            method = " ".join(w.text for w in columns["method"] if not w.small)
            rows.append(
                FactorRow(
                    page=layout.page,
                    group=group,
                    food=food,
                    food_marks=food_marks,
                    method=method.replace("*", "").strip(),
                    factor=float(factor.replace(",", ".")),
                    from_1985=star or "*" in method,
                )
            )
    return rows


# --- The PDF ---


def fetch_pdf(fetcher) -> Path:
    """The PDF in raw/, downloaded once and checked against the repository's MD5."""
    body = fetcher.fetch(TAFERA_URL, PDF_CACHE_NAME)
    digest = hashlib.md5(body).hexdigest()
    if digest != TAFERA_MD5:
        raise ValueError(f"TAFERA: MD5 {digest} is not the reviewed copy ({TAFERA_MD5})")
    return fetcher.cache_dir / PDF_CACHE_NAME


def layout_of(page_number: int, page) -> PageLayout:
    """The layout of a pdfplumber page."""
    chars = [
        Char(c["text"], c["x0"], c["x1"], c["top"], c["bottom"], c["size"], c.get("upright", True))
        for c in page.chars
    ]
    rects = [Box(r["x0"], r["x1"], r["top"], r["bottom"]) for r in page.rects]
    lines = [Box(l["x0"], l["x1"], l["top"], l["bottom"]) for l in page.lines]
    return PageLayout(page_number, chars, rects, lines)


def read_pdf(path: Path) -> tuple[list[ServingRow], list[FactorRow]]:
    """Both tables from the PDF, checked against the number of entries of each."""
    import pdfplumber

    servings: list[ServingRow] = []
    factors: list[FactorRow] = []
    with pdfplumber.open(path) as pdf:
        for number in TABLE1_PAGES:
            servings += parse_table1(layout_of(number, pdf.pages[number - 1]))
        for number in TABLE2_PAGES:
            if number == TABLE2_PAGES.start:
                continue  # the introduction of table II, with its example
            factors += parse_table2(layout_of(number, pdf.pages[number - 1]))
    if len(servings) != TABLE1_ROWS or len(factors) != TABLE2_ROWS:
        raise ValueError(
            f"TAFERA: {len(servings)} rows in table I and {len(factors)} in table II, "
            f"expected {TABLE1_ROWS} and {TABLE2_ROWS}"
        )
    return servings, factors
