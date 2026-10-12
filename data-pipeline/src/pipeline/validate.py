"""Validations that run on every build (docs/02-datos-alimentos.md §10).

The ones that point to a reading error raise ValidationError and stop the
pipeline; the rest return findings for the quality report.
"""

import csv
import math
import sqlite3
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

from pipeline.catalog_db import search
from pipeline.parse_tpca import SourceRow
from pipeline.records import NUTRITION_COLUMNS, Food

EXPECTED_FOOD_ROWS = 1125
EXPECTED_PREPARED_ROWS = 1103
EXPECTED_DISHES = 567  # after merging strata; a different number goes to the report
GOLDEN_MIN_ROWS = 30
GOLDEN_COLUMNS = (
    "energy_kcal", "protein_g", "fat_g", "carbs_total_g", "carbs_avail_g", "fiber_g", "sodium_mg",
)  # fmt: skip
MACROS = ("protein_g", "fat_g", "carbs_total_g", "carbs_avail_g", "fiber_g")
ENERGY_TOLERANCE = 0.15


class ValidationError(Exception):
    pass


class GoldenSampleError(ValidationError):
    pass


def check_counts(food_rows: int, prepared_rows: int) -> None:
    problems = []
    if food_rows != EXPECTED_FOOD_ROWS:
        problems.append(f"{food_rows} alimentos, se esperaban {EXPECTED_FOOD_ROWS}")
    if prepared_rows != EXPECTED_PREPARED_ROWS:
        problems.append(f"{prepared_rows} filas de preparados, se esperaban {EXPECTED_PREPARED_ROWS}")
    if problems:
        raise ValidationError("Conteos distintos de la fuente: " + "; ".join(problems))


def check_ranges(rows: list[SourceRow]) -> None:
    problems = []
    for row in rows:
        label = f"{row.code}{' ' + row.stratum if row.stratum else ''}"
        for key, value in row.values.items():
            if value is None:
                continue
            if value < 0:
                problems.append(f"{label} {key} = {value} (negativo)")
            elif key in MACROS and value > 100:
                problems.append(f"{label} {key} = {value} (más de 100 g por 100 g)")
    if problems:
        raise ValidationError("Valores imposibles, probable error de lectura:\n" + "\n".join(problems))


@dataclass(frozen=True)
class Coherence:
    declared: float
    computed: float
    difference: float  # relative to the declared energy


def energy_coherence(food: Food) -> Coherence | None:
    """4·protein + 4·available carbs + 9·fat + 2·fiber against the declared kcal.

    Without available carbs, total carbs minus fiber. If any other term is missing,
    the check is skipped (None).
    """
    terms = (food.energy_kcal, food.protein_g, food.fat_g, food.fiber_g)
    if any(term is None for term in terms):
        return None
    if food.carbs_avail_g is not None:
        carbs = food.carbs_avail_g
    elif food.carbs_total_g is not None:
        carbs = food.carbs_total_g - food.fiber_g
    else:
        return None
    computed = 4 * food.protein_g + 4 * carbs + 9 * food.fat_g + 2 * food.fiber_g
    declared = food.energy_kcal
    if declared > 0:
        difference = abs(computed - declared) / declared
    else:
        difference = 0.0 if computed == 0 else math.inf
    return Coherence(declared, computed, difference)


def _normalized(name: str) -> str:
    decomposed = unicodedata.normalize("NFKD", name.casefold())
    letters = "".join(char for char in decomposed if not unicodedata.combining(char))
    return " ".join(letters.split())


def duplicate_names(foods: list[Food]) -> list[list[str]]:
    groups: dict[str, list[str]] = {}
    for food in foods:
        groups.setdefault(_normalized(food.name), []).append(food.source_id)
    return [ids for ids in groups.values() if len(ids) > 1]


def check_golden(path: Path, foods: list[Food]) -> int:
    """Compare the hand-copied control sample with the catalog. Returns the rows checked."""
    with path.open(encoding="utf-8", newline="") as file:
        rows = [row for row in csv.DictReader(file) if any((v or "").strip() for v in row.values())]
    if len(rows) < GOLDEN_MIN_ROWS:
        raise GoldenSampleError(
            f"La muestra de control {path.name} tiene {len(rows)} filas; se necesitan "
            f"{GOLDEN_MIN_ROWS}. Cópialas a mano desde el PDF de las TPCA (ver docs/desarrollo.md)."
        )

    by_id = {food.source_id: food for food in foods}
    problems = []
    for line, row in enumerate(rows, start=2):
        code = row["source_id"].strip()
        food = by_id.get(code)
        if food is None:
            problems.append(f"línea {line}: {code} no existe en el catálogo")
            continue
        for column in GOLDEN_COLUMNS:
            cell = (row[column] or "").strip()
            try:
                expected = None if cell == "" else float(cell)
            except ValueError:
                problems.append(f"línea {line}: {code} {column} = {cell!r} no es un número")
                continue
            # The sample copies the TPCA: a value completed from USDA (phase 6) is not theirs.
            completed = (food.provenance or {}).get("completed", {})
            actual = None if column in completed else getattr(food, column)
            if expected != actual:
                problems.append(f"{code} {column}: muestra {cell or 'vacío'}, catálogo {actual}")
    if problems:
        raise ValidationError("La muestra de control no coincide:\n" + "\n".join(problems))
    return len(rows)


SEARCH_CHECKS = (('"aji"*', "aji", "ají"), ('"platano"*', "platano", "plátano"))


def check_search(conn: sqlite3.Connection) -> None:
    for fts_query, typed, expected in SEARCH_CHECKS:
        names = [row["name"].casefold() for row in search(conn, fts_query)]
        if not any(expected in name for name in names):
            raise ValidationError(f'La búsqueda "{typed}" no encontró "{expected}"')


@dataclass
class Coverage:
    total: int = 0
    missing: dict[str, int] = field(default_factory=dict)
    count_by_group: dict[str, int] = field(default_factory=dict)
    missing_by_group: dict[str, dict[str, int]] = field(default_factory=dict)


def coverage(foods: list[Food]) -> Coverage:
    result = Coverage(total=len(foods), missing={column: 0 for column in NUTRITION_COLUMNS})
    for food in foods:
        group = food.group_code or ""
        result.count_by_group[group] = result.count_by_group.get(group, 0) + 1
        by_group = result.missing_by_group.setdefault(group, {c: 0 for c in NUTRITION_COLUMNS})
        for column in NUTRITION_COLUMNS:
            if getattr(food, column) is None:
                result.missing[column] += 1
                by_group[column] += 1
    return result
