"""Load the hand-maintained CSV files in curated/ (docs/02-datos-alimentos.md §10).

Every row needs a non-empty `source`. A `source_id` is either a TPCA code that
exists in the catalog (A12, SE25) or an own id with a type prefix
(dish-lomo-saltado, prod-7750000000000). Anything else stops the pipeline.
"""

import csv
import re
from dataclasses import dataclass
from pathlib import Path

from pipeline.records import NUTRITION_COLUMNS

CURATED_PREFIXES = ("dish-", "prod-")
_TPCA_CODE = re.compile(r"^[A-Z]{1,2}\d+$")
# Group S of the TPCA (prepared dishes): two letters, SS155, SE25.
_TPCA_DISH = re.compile(r"^S[A-Z]\d+$")
# Nutrients that USDA may complete (docs/02 §5): never energy or the macronutrients.
USDA_NUTRIENTS = ("sugars_g", "sat_fat_g", "fiber_g")


@dataclass(frozen=True)
class Alias:
    source_id: str
    alias: str
    source: str


@dataclass(frozen=True)
class Serving:
    source_id: str
    label: str
    grams: float
    is_default: bool
    source: str


def _read_rows(path: Path, columns: list[str], known_ids: set[str]) -> list[tuple[int, dict]]:
    with path.open(encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)
        missing = [column for column in columns if column not in (reader.fieldnames or [])]
        if missing:
            raise ValueError(f"{path.name}: missing column(s) {missing}")
        rows = []
        for line, row in enumerate(reader, start=2):
            row = {key: (value or "").strip() for key, value in row.items()}
            if not row["source"]:
                raise ValueError(f"{path.name} line {line}: empty source")
            _check_source_id(row["source_id"], known_ids, f"{path.name} line {line}")
            rows.append((line, row))
        return rows


def _check_source_id(source_id: str, known_ids: set[str], where: str) -> None:
    if not _TPCA_CODE.match(source_id) and not source_id.startswith(CURATED_PREFIXES):
        raise ValueError(f"{where}: own source_id {source_id!r} needs a prefix {CURATED_PREFIXES}")
    if source_id not in known_ids:
        raise ValueError(f"{where}: unknown source_id {source_id!r}")


def load_aliases(path: Path, known_ids: set[str]) -> list[Alias]:
    rows = _read_rows(path, ["source_id", "alias", "source"], known_ids)
    return [Alias(row["source_id"], row["alias"], row["source"]) for _line, row in rows]


def load_servings(path: Path, known_ids: set[str]) -> list[Serving]:
    columns = ["source_id", "label", "grams", "is_default", "source"]
    servings = []
    for line, row in _read_rows(path, columns, known_ids):
        try:
            grams = float(row["grams"])
        except ValueError:
            raise ValueError(f"{path.name} line {line}: grams {row['grams']!r} is not a number")
        if grams <= 0:
            raise ValueError(f"{path.name} line {line}: grams must be positive")
        is_default = row["is_default"].lower() in {"1", "true", "sí", "si"}
        servings.append(Serving(row["source_id"], row["label"], grams, is_default, row["source"]))
    return servings


# --- Phase 6: cooking factors, USDA map and standard recipes ---


@dataclass(frozen=True)
class CookingFactor:
    source_id: str
    method: str
    # Raw grams per cooked gram: raw = cooked × factor (TAFERA table II).
    cooked_to_raw_factor: float
    source: str


@dataclass(frozen=True)
class UsdaMapping:
    source_id: str
    fdc_id: int
    nutrients: tuple[str, ...]
    source: str


@dataclass(frozen=True)
class Dish:
    dish_id: str
    name: str
    servings: int
    final_cooked_grams: float
    # The group S menu estimate of the same dish, which the recipe goes before in the search.
    related_source_id: str | None
    source: str
    # Nutrients the source leaves without amount (salt «con moderación»): unknown, not zero.
    missing_nutrients: tuple[str, ...] = ()
    # Variants of one dish (the same recipe measured with another cup): the detail offers
    # them all and the search shows only the one without variant_of.
    variant_of: str | None = None
    variant_label: str = ""

    @property
    def variant_or_self(self) -> str:
        return self.variant_of or self.dish_id


@dataclass(frozen=True)
class DishItem:
    dish_id: str
    ingredient_source_id: str
    grams_raw: float
    source: str


def _read_csv(path: Path, columns: list[str]) -> list[tuple[int, dict]]:
    """Rows with their line number; every row needs a non-empty source."""
    with path.open(encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)
        missing = [column for column in columns if column not in (reader.fieldnames or [])]
        if missing:
            raise ValueError(f"{path.name}: missing column(s) {missing}")
        rows = []
        for line, row in enumerate(reader, start=2):
            row = {key: (value or "").strip() for key, value in row.items()}
            if not row["source"]:
                raise ValueError(f"{path.name} line {line}: empty source")
            rows.append((line, row))
        return rows


def _positive(value: str, column: str, where: str) -> float:
    try:
        number = float(value)
    except ValueError:
        raise ValueError(f"{where}: {column} {value!r} is not a number")
    if number <= 0:
        raise ValueError(f"{where}: {column} must be positive")
    return number


def load_cooking_factors(path: Path, known_ids: set[str]) -> list[CookingFactor]:
    factors = []
    seen = set()
    for line, row in _read_rows(path, ["source_id", "method", "cooked_to_raw_factor", "source"], known_ids):
        where = f"{path.name} line {line}"
        if not row["method"]:
            raise ValueError(f"{where}: empty method")
        key = (row["source_id"], row["method"])
        if key in seen:
            raise ValueError(f"{where}: repeated method {row['method']!r} for {row['source_id']}")
        seen.add(key)
        factor = _positive(row["cooked_to_raw_factor"], "cooked_to_raw_factor", where)
        factors.append(CookingFactor(row["source_id"], row["method"], factor, row["source"]))
    return factors


def load_usda_map(path: Path, known_ids: set[str]) -> list[UsdaMapping]:
    mappings = []
    seen = set()
    for line, row in _read_rows(path, ["source_id", "fdc_id", "nutrients", "source"], known_ids):
        where = f"{path.name} line {line}"
        if "pendiente" in row["source"].lower():
            raise ValueError(f"{where}: pending approval ({row['source']})")
        if not row["fdc_id"].isdigit():
            raise ValueError(f"{where}: fdc_id {row['fdc_id']!r} is not a FoodData Central id")
        nutrients = tuple(n.strip() for n in row["nutrients"].split(";") if n.strip())
        if not nutrients:
            raise ValueError(f"{where}: no nutrients to complete")
        for nutrient in nutrients:
            if nutrient not in USDA_NUTRIENTS:
                raise ValueError(f"{where}: USDA cannot complete {nutrient!r}, only {USDA_NUTRIENTS}")
        if row["source_id"] in seen:
            raise ValueError(f"{where}: {row['source_id']} is mapped twice")
        seen.add(row["source_id"])
        mappings.append(UsdaMapping(row["source_id"], int(row["fdc_id"]), nutrients, row["source"]))
    return mappings


def load_dishes(path: Path, known_ids: set[str]) -> list[Dish]:
    columns = ["dish_id", "name", "servings", "final_cooked_grams", "related_source_id", "source"]
    dishes = []
    seen = set()
    for line, row in _read_csv(path, columns):
        where = f"{path.name} line {line}"
        dish_id = row["dish_id"]
        if not dish_id.startswith("dish-"):
            raise ValueError(f"{where}: dish_id {dish_id!r} needs the prefix dish-")
        if dish_id in seen:
            raise ValueError(f"{where}: repeated dish_id {dish_id!r}")
        seen.add(dish_id)
        if not row["name"]:
            raise ValueError(f"{where}: empty name")
        if not row["servings"].isdigit() or int(row["servings"]) < 1:
            raise ValueError(f"{where}: servings {row['servings']!r} must be a whole number of 1 or more")
        grams = _positive(row["final_cooked_grams"], "final_cooked_grams", where)
        related = row["related_source_id"] or None
        if related is not None and (related not in known_ids or not _TPCA_DISH.match(related)):
            raise ValueError(f"{where}: related_source_id {related!r} is not a group S dish of the catalog")
        missing = tuple(n.strip() for n in row.get("missing_nutrients", "").split(";") if n.strip())
        for nutrient in missing:
            if nutrient not in NUTRITION_COLUMNS:
                raise ValueError(f"{where}: missing_nutrients {nutrient!r} is not a nutrient column")
        variant_of = row.get("variant_of", "") or None
        if variant_of is not None and related is not None:
            raise ValueError(f"{where}: a variant is not searched, so it has no related_source_id {related!r}")
        dishes.append(
            Dish(
                dish_id, row["name"], int(row["servings"]), grams, related, row["source"], missing,
                variant_of, row.get("variant_label", ""),
            )
        )
    _check_variants(path.name, dishes)
    return dishes


def _check_variants(name: str, dishes: list[Dish]) -> None:
    by_id = {dish.dish_id: dish for dish in dishes}
    for dish in dishes:
        if dish.variant_of is None:
            continue
        base = by_id.get(dish.variant_of)
        if base is None or base.variant_of is not None:
            raise ValueError(f"{name}: {dish.dish_id} is a variant of {dish.variant_of!r}, not a base recipe")
        for member in (dish, base):
            if not member.variant_label:
                raise ValueError(f"{name}: {member.dish_id} needs a variant_label")


def load_dish_items(path: Path, dishes: list[Dish], known_ids: set[str]) -> list[DishItem]:
    dish_ids = {dish.dish_id for dish in dishes}
    items = []
    for line, row in _read_csv(path, ["dish_id", "ingredient_source_id", "grams_raw", "source"]):
        where = f"{path.name} line {line}"
        if row["dish_id"] not in dish_ids:
            raise ValueError(f"{where}: unknown dish_id {row['dish_id']!r}")
        ingredient = row["ingredient_source_id"]
        if ingredient not in known_ids:
            raise ValueError(f"{where}: unknown ingredient {ingredient!r}")
        if _TPCA_DISH.match(ingredient) or ingredient.startswith("dish-"):
            raise ValueError(f"{where}: {ingredient!r} is a dish, not an ingredient")
        grams = _positive(row["grams_raw"], "grams_raw", where)
        items.append(DishItem(row["dish_id"], ingredient, grams, row["source"]))
    for dish_id in sorted(dish_ids - {item.dish_id for item in items}):
        raise ValueError(f"{path.name}: the recipe {dish_id} has no ingredients")
    return items
