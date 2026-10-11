"""Turn TPCA rows into catalog foods (docs/02-datos-alimentos.md §2 and §8).

Foods map one to one. Group S has one row per dish and socioeconomic stratum;
each dish becomes one food whose values are the median of the strata that have
the value, plus the energy range. Dishes without stratum come from laboratory
analysis, not from the menu survey, so they keep their single value as 'table'.
"""

from collections import Counter
from dataclasses import dataclass
from statistics import median

from pipeline.parse_tpca import SourceRow, note_origin
from pipeline.records import NUTRITION_COLUMNS, Food

SOURCE = "tpca"
SOURCE_VERSION = "TPCA 11.ª ed. 2025"


def _group_code(code: str) -> str:
    return code.rstrip("0123456789")


def _split_values(values: dict[str, float | None]) -> tuple[dict, dict]:
    columns = {key: value for key, value in values.items() if key in NUTRITION_COLUMNS}
    nutrients = {key: value for key, value in values.items() if key not in NUTRITION_COLUMNS}
    return columns, nutrients


def _note_provenance(list_name: str, note: str | None) -> dict:
    if note is None:
        return {}
    return {"tpca_note": note, "origin": note_origin(list_name, note)}


def normalize_foods(rows: list[SourceRow]) -> list[Food]:
    group_names: dict[str, set[str | None]] = {}
    foods = []
    for row in rows:
        group_code = _group_code(row.code)
        group_names.setdefault(group_code, set()).add(row.group)
        columns, nutrients = _split_values(row.values)
        foods.append(
            Food(
                source=SOURCE,
                source_id=row.code,
                source_version=SOURCE_VERSION,
                kind="generic",
                name=row.name,
                group_code=group_code,
                basis="100g",
                quality="table",
                nutrients=nutrients,
                provenance=_note_provenance("alimentos", row.note) or None,
                **columns,
            )
        )
    mixed = {code: names for code, names in group_names.items() if len(names) > 1}
    if mixed:
        raise ValueError(f"Group letters with more than one group name: {mixed}")
    return foods


@dataclass
class ConsolidatedDishes:
    foods: list[Food]
    # Codes whose name is spelled differently across strata: chosen name first.
    name_variants: dict[str, list[str]]


def _median_or_none(values: list[float | None]) -> float | None:
    present = [value for value in values if value is not None]
    return median(present) if present else None


def consolidate_dishes(rows: list[SourceRow]) -> ConsolidatedDishes:
    by_code: dict[str, list[SourceRow]] = {}
    for row in rows:
        by_code.setdefault(row.code, []).append(row)

    foods = []
    name_variants = {}
    for code, dish_rows in by_code.items():
        # Most frequent spelling; most_common breaks ties by first appearance.
        names = Counter(row.name for row in dish_rows)
        name = names.most_common(1)[0][0]
        if len(names) > 1:
            name_variants[code] = [name] + [n for n in names if n != name]

        notes = {row.note for row in dish_rows if row.note is not None}
        if len(notes) > 1:
            raise ValueError(f"{code}: different footnote marks {notes}")
        note_info = _note_provenance("preparados", next(iter(notes), None))

        strata = [row.stratum for row in dish_rows]
        if all(stratum is None for stratum in strata):
            if len(dish_rows) != 1:
                raise ValueError(f"{code}: {len(dish_rows)} rows without stratum")
            values = dict(dish_rows[0].values)
            quality, energy_range = "table", (None, None)
            provenance = note_info or None
        elif any(stratum is None for stratum in strata):
            raise ValueError(f"{code}: rows with and without stratum")
        else:
            keys = dish_rows[0].values.keys()
            values = {key: _median_or_none([row.values[key] for row in dish_rows]) for key in keys}
            energies = [row.values["energy_kcal"] for row in dish_rows]
            present = [energy for energy in energies if energy is not None]
            quality = "menu_estimate"
            energy_range = (min(present), max(present)) if present else (None, None)
            provenance = {"method": "median_of_strata", "strata": strata} | note_info

        columns, nutrients = _split_values(values)
        foods.append(
            Food(
                source=SOURCE,
                source_id=code,
                source_version=SOURCE_VERSION,
                kind="dish",
                name=name,
                group_code=_group_code(code),
                basis="100g",
                quality=quality,
                energy_kcal_min=energy_range[0],
                energy_kcal_max=energy_range[1],
                nutrients=nutrients,
                provenance=provenance,
                **columns,
            )
        )
    return ConsolidatedDishes(foods=foods, name_variants=name_variants)


def is_high_variability(minimum: float | None, maximum: float | None) -> bool:
    """docs/02 §2: a dish is highly variable when its maximum energy is over twice its minimum."""
    if minimum is None or maximum is None:
        return False
    return maximum > 2 * minimum
