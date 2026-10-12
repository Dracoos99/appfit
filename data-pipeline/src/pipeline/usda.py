"""Complete sugars, saturated fat and fiber of TPCA foods with USDA SR Legacy.

docs/02-datos-alimentos.md §5: USDA never replaces a value the TPCA have, never changes
energy or the macronutrients, and adds no foods. Each pairing comes from
curated/usda_map.csv, reviewed by hand, and each completed value is noted in `provenance`.
"""

import csv
from dataclasses import replace
from pathlib import Path

from pipeline.curated import UsdaMapping
from pipeline.records import Food

USDA_SOURCE = "USDA FoodData Central, SR Legacy"
# Nutrient names in SR Legacy's nutrient.csv, all in grams per 100 g. Chosen by name, so a
# change of numbering between releases cannot pick another nutrient. SR Legacy calls total
# sugars «Sugars, Total» (the API's «Sugars, total including NLEA»).
SR_LEGACY_NAMES = {
    "Sugars, Total": "sugars_g",
    "Fatty acids, total saturated": "sat_fat_g",
    "Fiber, total dietary": "fiber_g",
}


def read_sr_legacy(directory: Path) -> dict[int, dict[str, float]]:
    """fdc_id → the three nutrients it has, from the CSV files of the SR Legacy download."""
    with (directory / "nutrient.csv").open(encoding="utf-8", newline="") as file:
        columns = {
            int(row["id"]): SR_LEGACY_NAMES[row["name"]]
            for row in csv.DictReader(file)
            if row["name"] in SR_LEGACY_NAMES
        }
    if sorted(columns.values()) != sorted(SR_LEGACY_NAMES.values()):
        raise ValueError(f"nutrient.csv does not have all of {sorted(SR_LEGACY_NAMES)}")
    values: dict[int, dict[str, float]] = {}
    with (directory / "food_nutrient.csv").open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            column = columns.get(int(row["nutrient_id"]))
            if column is not None and row["amount"] != "":
                values.setdefault(int(row["fdc_id"]), {})[column] = float(row["amount"])
    return values


def _whole(food: Food, nutrient: str) -> float | None:
    """The TPCA value a completed one is part of: a food whose sugars exceed its available
    carbohydrates (or its saturated fat, its fat) is not the food USDA describes."""
    if nutrient == "sugars_g":
        return food.carbs_avail_g if food.carbs_avail_g is not None else food.carbs_total_g
    if nutrient == "sat_fat_g":
        return food.fat_g
    return food.carbs_total_g


def apply_usda(
    foods: list[Food], mappings: list[UsdaMapping], usda: dict[int, dict[str, float]]
) -> list[Food]:
    """The foods with the mapped nutrients completed; any mapping that does not fit stops it."""
    by_id = {mapping.source_id: mapping for mapping in mappings}
    result = []
    for food in foods:
        mapping = by_id.get(food.source_id)
        if mapping is None:
            result.append(food)
            continue
        if food.basis != "100g":
            raise ValueError(f"{food.source_id} is per 100 ml; USDA SR Legacy gives values per 100 g")
        if mapping.fdc_id not in usda:
            raise ValueError(f"{food.source_id}: fdc_id {mapping.fdc_id} is not in SR Legacy")
        completed = dict((food.provenance or {}).get("completed", {}))
        changes = {}
        for nutrient in mapping.nutrients:
            if getattr(food, nutrient) is not None:
                raise ValueError(f"{food.source_id}: the TPCA already give {nutrient}; USDA never replaces it")
            if nutrient not in usda[mapping.fdc_id]:
                raise ValueError(f"{food.source_id}: fdc_id {mapping.fdc_id} has no {nutrient}")
            value = usda[mapping.fdc_id][nutrient]
            whole = _whole(food, nutrient)
            if whole is not None and value > whole:
                raise ValueError(
                    f"{food.source_id}: USDA {nutrient} {value} exceeds what it is part of in the TPCA ({whole})"
                )
            changes[nutrient] = value
            completed[nutrient] = {"source": USDA_SOURCE, "fdc_id": mapping.fdc_id}
        result.append(replace(food, **changes, provenance={**(food.provenance or {}), "completed": completed}))
    return result
