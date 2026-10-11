"""Read the TPCA web tables (cached HTML) into rows.

Each cell carries a `headers` attribute with its column id, so columns are read
by id, not by position, and an unknown column stops the pipeline. Values carry
their unit ("351kcal", "9.20g", "57µg"), which is checked against the column.
The site shows a missing value as -1 ("-1mg", "-1.00g"): every negative value
becomes None. Zero is a real value.
"""

import re
from dataclasses import dataclass
from html.parser import HTMLParser

# Column id (without "view-" and "-table-column") -> (key, unit).
# Columns of foods.* use its names; the rest use their INFOODS tag, as printed in
# the table header. Folic acid has no tag in the TPCA, so it keeps a literal name.
NUTRIENT_COLUMNS: dict[str, tuple[str, str]] = {
    "field-energia-enerc-kcal": ("energy_kcal", "kcal"),
    "field-energia-enerc-kj": ("ENERC_KJ", "kJ"),
    "field-agua-water": ("WATER", "g"),
    "field-proteinas-procnt": ("protein_g", "g"),
    "field-grasa-total-fat": ("fat_g", "g"),
    "field-carbohidratos-totales-choc": ("carbs_total_g", "g"),
    "field-carbohidratos-disponibles": ("carbs_avail_g", "g"),
    "field-fibra-dietaria-fibtg": ("fiber_g", "g"),
    "field-cenizas-ash": ("ASH", "g"),
    "field-calcio-ca": ("CA", "mg"),
    "field-fosforo-p": ("P", "mg"),
    "field-zinc-zn": ("ZN", "mg"),
    "field-hierro-fe": ("FE", "mg"),
    "field-sodio-na": ("sodium_mg", "mg"),
    "field-potasio-k": ("K", "mg"),
    "field-b-caroteno-equivalentes-to": ("CARTBQ", "µg"),
    "field-vitamina-a-equivalentes-to": ("VITA", "µg"),
    "field-tiamina-thia": ("THIA", "mg"),
    "field-riboflavina-ribf": ("RIBF", "mg"),
    "field-niacina-nia": ("NIA", "mg"),
    "field-vitamina-c-vitc": ("VITC", "mg"),
    "field-acido-folico": ("ACIDO_FOLICO", "µg"),
}
NUTRIENT_UNITS: dict[str, str] = dict(NUTRIENT_COLUMNS.values())
TEXT_COLUMNS = {"field-codigo", "title", "field-grupo-de-alimentos", "field-estrato", "operations"}

# Footnote marks after a name. The website keeps them but does not explain them;
# the legend is printed at the bottom of each page of the PDF (11th ed., 2025):
# main table pages 16-104, group S pages 106-185 (the PDF prints "análiis").
NOTE_ORIGINS: dict[str, dict[str, str]] = {
    "alimentos": {
        "*": "Tabla INCAP 2012",
        "**": "Tabla Boliviana 2005",
        "***": "Tabla Uruguaya",
        "****": "FAO",
    },
    "preparados": {"*": "Información proveniente de análisis químico"},
}

_VALUE = re.compile(r"^(-?\d+(?:\.\d+)?)\s*([A-Za-zµμ]+)$")
_NOTE = re.compile(r"^(.*?)\s*(\*+)$")
_CODE = re.compile(r"^[A-Z]{1,2}\d+$")


@dataclass(frozen=True)
class SourceRow:
    code: str
    name: str
    note: str | None  # footnote mark as printed ("*", "**", ...)
    group: str | None  # food group as printed (foods only)
    stratum: str | None  # A-E (prepared only; None for "Nulo")
    values: dict[str, float | None]


def parse_value(text: str, unit: str) -> float | None:
    match = _VALUE.match(text.strip())
    if match is None:
        raise ValueError(f"Unexpected cell {text!r}")
    number, found_unit = match.groups()
    if found_unit.replace("μ", "µ").lower() != unit.lower():
        raise ValueError(f"Cell {text!r} is not in {unit}")
    value = float(number)
    return None if value < 0 else value


def split_note(name: str) -> tuple[str, str | None]:
    match = _NOTE.match(name.strip())
    if match is None:
        return name.strip(), None
    return match.group(1), match.group(2)


def note_origin(list_name: str, note: str) -> str:
    return NOTE_ORIGINS[list_name][note]


class _TableCells(HTMLParser):
    """Collect each table row as {column id: text} from cells with a headers attribute."""

    def __init__(self):
        super().__init__()
        self.rows: list[dict[str, str]] = []
        self._row: dict[str, str] | None = None
        self._column: str | None = None
        self._text: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self._row = {}
        elif tag == "td" and self._row is not None:
            headers = dict(attrs).get("headers") or ""
            self._column = headers.removeprefix("view-").removesuffix("-table-column")
            self._text = []

    def handle_data(self, data):
        if self._column is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag == "td" and self._column is not None and self._row is not None:
            self._row[self._column] = " ".join("".join(self._text).split())
            self._column = None
        elif tag == "tr" and self._row is not None:
            if self._row:
                self.rows.append(self._row)
            self._row = None


def parse_page(html: str, list_name: str) -> list[SourceRow]:
    cells = _TableCells()
    cells.feed(html)
    return [_to_row(row, list_name) for row in cells.rows]


def _to_row(row: dict[str, str], list_name: str) -> SourceRow:
    unknown = set(row) - TEXT_COLUMNS - set(NUTRIENT_COLUMNS)
    if unknown:
        raise ValueError(f"Unknown column(s) {sorted(unknown)}: the TPCA site changed")

    code = row.get("field-codigo", "")
    if not _CODE.match(code):
        raise ValueError(f"Unexpected code {code!r}")
    name, note = split_note(row["title"])
    if note is not None:
        note_origin(list_name, note)  # an unknown mark is an error

    stratum = row.get("field-estrato")
    if stratum == "Nulo":
        stratum = None

    values = {
        key: parse_value(row[column], unit)
        for column, (key, unit) in NUTRIENT_COLUMNS.items()
        if column in row
    }
    return SourceRow(
        code=code,
        name=name,
        note=note,
        group=row.get("field-grupo-de-alimentos"),
        stratum=stratum,
        values=values,
    )
