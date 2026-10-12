"""Turn the household measures of published recipes into dishes.csv and dish_items.csv.

Usage:
  uv run --directory data-pipeline python -m pipeline.dish_measures

The CENAN recipes give «1 ¼ tazas de arroz» or «½ kg de papa blanca», not grams, and no
cooked weight. Decided with the owner: each line becomes grams with TAFERA 2016 table I
(cups «de loza al ras», spoons «llena»), with the grams the recipe prints, or with gross
grams and TAFERA's edible share; the final cooked weight is estimated with the cooking
factors of table II, as in decision F6-11 (an ingredient without a method counts raw).
A recipe enters only if every line with an amount can be converted this way.

Reads curated/dish_recipes.csv (one row per recipe) and dish_measures.csv (one row per
ingredient line, as printed), the TAFERA table and cooking_factors.csv. Every conversion
is written in the source of its ingredient. A row whose source still says it is pending
approval stops the run.
"""

import csv
import sys
from dataclasses import dataclass
from pathlib import Path

from pipeline.curated import Dish, DishItem
from pipeline.paths import CURATED_DIR

PENDING = "pendiente"
MEASURES = ("tafera", "grams", "gross_grams")
TAFERA = "TAFERA 2016, tabla I"
COOKED = "peso cocido estimado con TAFERA 2016, tabla II (F6-11)"


@dataclass(frozen=True)
class Data:
    recipes: list[dict]
    measures: list[dict]
    tafera: dict[str, dict]
    factors: dict[tuple[str, str], float]


def _read(path: Path, approved: bool = False) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as file:
        rows = [{k: (v or "").strip() for k, v in row.items()} for row in csv.DictReader(file)]
    if approved:
        for line, row in enumerate(rows, start=2):
            if not row.get("source"):
                raise ValueError(f"{path.name} line {line}: empty source")
            if PENDING in row["source"].lower():
                raise ValueError(f"{path.name} line {line}: pending approval ({row['source']})")
    return rows


def load_measures(directory: Path) -> Data:
    return Data(
        recipes=_read(directory / "dish_recipes.csv", approved=True),
        measures=_read(directory / "dish_measures.csv", approved=True),
        tafera={row["code"]: row for row in _read(directory / "tafera_table1.csv")},
        factors={
            (row["source_id"], row["method"]): float(row["cooked_to_raw_factor"])
            for row in _read(directory / "cooking_factors.csv")
        },
    )


def _number(value: float) -> str:
    """3 decimals at most, as in the conversion a person would write down."""
    return f"{value:.3f}".rstrip("0").rstrip(".")


def _grams(row: dict, recipe_source: str, tafera: dict[str, dict]) -> tuple[float, str]:
    amount = float(row["amount"])
    printed = f"{recipe_source}: «{row['line']}» = "
    if row["measure"] == "grams":
        return amount, printed + f"{_number(amount)} g"
    measure = tafera.get(row["tafera_code"])
    if measure is None:
        raise ValueError(f"{row['dish_id']}: TAFERA code {row['tafera_code']!r} not found")
    where = f"({TAFERA}, p. {measure['page']}, {row['tafera_code']})"
    if row["measure"] == "tafera":
        net = float(measure["net_g"])
        return amount * net, printed + f"{_number(amount)} × {measure['unit']}, {_number(net)} g {where}"
    if not measure["edible_pct"]:
        raise ValueError(f"{row['dish_id']}: {row['tafera_code']} has no edible share")
    edible = float(measure["edible_pct"])
    return (
        amount * edible / 100,
        printed + f"{_number(amount)} g brutos × {_number(edible)} % comestible {where}",
    )


def build(data: Data) -> tuple[list[Dish], list[DishItem]]:
    known = {recipe["dish_id"] for recipe in data.recipes}
    for row in data.measures:
        if row["dish_id"] not in known:
            raise ValueError(f"dish_measures.csv: unknown recipe {row['dish_id']!r}")
        if row["measure"] not in MEASURES:
            raise ValueError(f"{row['dish_id']}: measure {row['measure']!r} is not one of {MEASURES}")
    dishes, items = [], []
    for recipe in data.recipes:
        cooked = 0.0
        for row in (m for m in data.measures if m["dish_id"] == recipe["dish_id"]):
            grams, source = _grams(row, recipe["source"], data.tafera)
            if row["method"]:
                factor = data.factors.get((row["source_id"], row["method"]))
                if factor is None:
                    raise ValueError(
                        f"{recipe['dish_id']}: {row['source_id']} has no cooking method {row['method']!r}"
                    )
                cooked += grams / factor
            else:
                cooked += grams
            items.append(DishItem(recipe["dish_id"], row["source_id"], grams, source))
        missing = tuple(n.strip() for n in recipe["missing_nutrients"].split(";") if n.strip())
        dishes.append(
            Dish(
                dish_id=recipe["dish_id"],
                name=recipe["name"],
                servings=int(recipe["servings"]),
                final_cooked_grams=cooked,
                related_source_id=recipe["related_source_id"] or None,
                source=f"{recipe['source']}; {COOKED}",
                missing_nutrients=missing,
                variant_of=recipe.get("variant_of") or None,
                variant_label=recipe.get("variant_label", ""),
            )
        )
    return dishes, items


def write_dishes(directory: Path, dishes: list[Dish], items: list[DishItem]) -> None:
    def write(name: str, header: list[str], rows: list[list]) -> None:
        with (directory / name).open("w", encoding="utf-8", newline="") as file:
            writer = csv.writer(file, lineterminator="\n")
            writer.writerow(header)
            writer.writerows(rows)

    write(
        "dishes.csv",
        ["dish_id", "name", "servings", "final_cooked_grams", "related_source_id", "missing_nutrients",
         "variant_of", "variant_label", "source"],
        [
            [d.dish_id, d.name, d.servings, _number(d.final_cooked_grams), d.related_source_id or "",
             ";".join(d.missing_nutrients), d.variant_of or "", d.variant_label, d.source]
            for d in dishes
        ],
    )
    write(
        "dish_items.csv",
        ["dish_id", "ingredient_source_id", "grams_raw", "source"],
        [[i.dish_id, i.ingredient_source_id, _number(i.grams_raw), i.source] for i in items],
    )


def main() -> int:
    dishes, items = build(load_measures(CURATED_DIR))
    write_dishes(CURATED_DIR, dishes, items)
    print(f"Recetas estándar: {len(dishes)} recetas y {len(items)} ingredientes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
