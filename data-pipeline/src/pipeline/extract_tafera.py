"""Extract tables I and II of TAFERA 2016 to curated/ (docs/02-datos-alimentos.md §3).

Usage:
  uv run --directory data-pipeline python -m pipeline.extract_tafera [--refresh]

Downloads the PDF into raw/ (once; --refresh asks again), reads both tables and writes
every row, with its page, to curated/tafera_table1.csv and curated/tafera_table2.csv.
Those files are what the owner reviews and what the catalog is built from; the PDF is
only needed again to repeat the extraction.
"""

import argparse
import csv
import sys
from pathlib import Path

from pipeline.http_cache import CachedFetcher
from pipeline.paths import CURATED_DIR, RAW_DIR
from pipeline.tafera import FactorRow, ServingRow, fetch_pdf, read_pdf

TABLE1_COLUMNS = [
    "page", "code", "food", "food_notes", "unit", "unit_notes", "net_g", "net_notes", "kcal",
    "gross_g", "edible_pct", "from_1985",
]
TABLE2_COLUMNS = ["page", "group", "food", "food_notes", "method", "factor", "from_1985"]


def _number(value: float | None) -> str:
    """As printed: 203.8, 731, 1.83; empty when the PDF has no value."""
    if value is None:
        return ""
    return str(int(value)) if value == int(value) else repr(value)


def _write(path: Path, columns: list[str], rows: list[list]) -> None:
    # newline="": the csv module writes its own line ends, the same on Windows.
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(columns)
        writer.writerows(rows)


def write_table1(path: Path, rows: list[ServingRow]) -> None:
    _write(
        path,
        TABLE1_COLUMNS,
        [
            [r.page, r.code, r.food, r.food_marks, r.unit, r.unit_marks, _number(r.net_g),
             r.net_marks, _number(r.kcal), _number(r.gross_g), _number(r.edible_pct),
             int(r.from_1985)]
            for r in rows
        ],
    )


def write_table2(path: Path, rows: list[FactorRow]) -> None:
    _write(
        path,
        TABLE2_COLUMNS,
        [
            [r.page, r.group, r.food, r.food_marks, r.method, _number(r.factor), int(r.from_1985)]
            for r in rows
        ],
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Extrae las tablas I y II de TAFERA 2016.")
    parser.add_argument("--refresh", action="store_true", help="descarga el PDF de nuevo")
    args = parser.parse_args(argv)
    pdf = fetch_pdf(CachedFetcher(RAW_DIR, refresh=args.refresh))
    servings, factors = read_pdf(pdf)
    write_table1(CURATED_DIR / "tafera_table1.csv", servings)
    write_table2(CURATED_DIR / "tafera_table2.csv", factors)
    print(f"TAFERA 2016: {len(servings)} filas de la tabla I y {len(factors)} de la tabla II")
    return 0


if __name__ == "__main__":
    sys.exit(main())
