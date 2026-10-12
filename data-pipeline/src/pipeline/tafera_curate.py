"""Turn the extracted TAFERA tables into curated/servings.csv and cooking_factors.csv.

Usage:
  uv run --directory data-pipeline python -m pipeline.tafera_curate

Reads curated/tafera_table1.csv and tafera_table2.csv (python -m pipeline.extract_tafera)
and three files the owner approves:

- tafera_map.csv: the TPCA food of each TAFERA food, or none (empty source_id). A
  qualifier goes in the label ("Unidad mediana (de panadería)") or the method.
- tafera_variants.csv: what a note means where it tells two rows of the same food and
  unit apart (µ1 "con cáscara y corazón"). An empty variant leaves the row out, and a
  source_id moves it to another food (the strained juice of a fruit).
- tafera_rows.csv: single rows left out ("skip") or moved to another food ("move").

Every TAFERA food needs a decision, and a rule whose source still says it is pending
approval stops the run: nothing reaches the catalog before the owner approves it.
Rows of servings.csv and cooking_factors.csv that do not come from TAFERA are kept.
"""

import csv
import sys
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from pipeline.curated import CookingFactor, Serving
from pipeline.paths import CURATED_DIR

TAFERA_SOURCE = "TAFERA 2016"
PENDING = "pendiente"


@dataclass(frozen=True)
class MapRule:
    source_id: str
    qualifier: str


@dataclass(frozen=True)
class VariantRule:
    variant: str  # empty: the row is left out
    source_id: str  # empty: the food's own TPCA food


@dataclass(frozen=True)
class RowRule:
    action: str  # "skip" or "move"
    source_id: str


@dataclass(frozen=True)
class Rules:
    foods: dict[tuple[str, str, str], MapRule]
    variants: dict[tuple[str, str, str], VariantRule]
    rows: dict[tuple[int, str], RowRule]


def _read(path: Path) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as file:
        rows = [{k: (v or "").strip() for k, v in row.items()} for row in csv.DictReader(file)]
    for line, row in enumerate(rows, start=2):
        if not row.get("source"):
            raise ValueError(f"{path.name} line {line}: empty source")
        if PENDING in row["source"].lower():
            raise ValueError(f"{path.name} line {line}: pending approval ({row['source']})")
    return rows


def load_rules(directory: Path) -> Rules:
    foods = {
        (r["table"], r["group"], r["tafera_food"]): MapRule(r["source_id"], r["qualifier"])
        for r in _read(directory / "tafera_map.csv")
    }
    variants = {
        (r["table"], r["tafera_food"], r["mark"]): VariantRule(r["variant"], r["source_id"])
        for r in _read(directory / "tafera_variants.csv")
    }
    rows = {}
    for r in _read(directory / "tafera_rows.csv"):
        if r["action"] not in ("skip", "move") or (r["action"] == "move") != bool(r["source_id"]):
            raise ValueError(f"tafera_rows.csv: bad rule for {r['page']} {r['code']}")
        rows[(int(r["page"]), r["code"])] = RowRule(r["action"], r["source_id"])
    return Rules(foods, variants, rows)


def _number(text: str) -> float:
    return float(text)


def _label(base: str, qualifier: str, variant: str) -> str:
    label = f"{base} ({qualifier})" if qualifier else base
    return f"{label}, {variant}" if variant else label


def _source(table: str, page: str, code: str, from_1985: str) -> str:
    text = f"{TAFERA_SOURCE}, tabla {table}, p. {page}" + (f", {code}" if code else "")
    return text + ("; dato de 1985" if from_1985 == "1" else "")


def build_servings(table1: Path, rules: Rules) -> list[Serving]:
    rows = _read_table(table1)
    shared = Counter((r["food"], r["unit"]) for r in rows)
    servings: list[Serving] = []
    codes: dict[tuple[str, str], str] = {}
    for row in rows:
        decision = rules.foods.get(("I", "", row["food"]))
        if decision is None:
            raise ValueError(f"tafera_map.csv: no decision for {row['food']!r} (p. {row['page']})")
        row_rule = rules.rows.get((int(row["page"]), row["code"]))
        if row_rule is not None and row_rule.action == "skip":
            continue
        source_id, variant = decision.source_id, ""
        mark = row["net_notes"]
        rule = rules.variants.get(("I", row["food"], mark)) if mark else None
        if rule is None and mark and shared[(row["food"], row["unit"])] > 1:
            raise ValueError(
                f"tafera_variants.csv: note {mark!r} of {row['food']!r} ({row['code']}) "
                "tells rows apart and needs a decision"
            )
        if rule is not None:
            if not rule.variant and not rule.source_id:
                continue
            variant = rule.variant
            source_id = rule.source_id or source_id
        if row_rule is not None:
            source_id = row_rule.source_id
        if not source_id:
            continue
        label = _label(row["unit"], decision.qualifier, variant)
        if (source_id, label) in codes:
            raise ValueError(
                f"{source_id} gets {label!r} twice: {codes[(source_id, label)]} and {row['code']}"
            )
        codes[(source_id, label)] = row["code"]
        servings.append(
            Serving(
                source_id=source_id,
                label=label,
                grams=_number(row["net_g"]),
                is_default=False,
                source=_source("I", row["page"], row["code"], row["from_1985"]),
            )
        )
    return servings


def build_factors(table2: Path, rules: Rules) -> list[CookingFactor]:
    factors: list[CookingFactor] = []
    seen: set[tuple[str, str]] = set()
    for row in _read_table(table2):
        decision = rules.foods.get(("II", row["group"], row["food"]))
        if decision is None:
            raise ValueError(
                f"tafera_map.csv: no decision for {row['group']} {row['food']!r} (p. {row['page']})"
            )
        source_id, parts = decision.source_id, [decision.qualifier] if decision.qualifier else []
        rule = rules.variants.get(("II", row["food"], row["food_notes"])) if row["food_notes"] else None
        if rule is not None:
            if not rule.variant and not rule.source_id:
                continue
            source_id = rule.source_id or source_id
            parts += [rule.variant] if rule.variant else []
        if not source_id:
            continue
        method = f"{row['method']} ({', '.join(parts)})" if parts else row["method"]
        if (source_id, method) in seen:
            raise ValueError(f"{source_id} gets the method {method!r} twice (p. {row['page']})")
        seen.add((source_id, method))
        factors.append(
            CookingFactor(
                source_id=source_id,
                method=method,
                cooked_to_raw_factor=_number(row["factor"]),
                source=_source("II", row["page"], "", row["from_1985"]),
            )
        )
    return factors


def _read_table(path: Path) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def _rewrite(path: Path, columns: list[str], generated: list[list]) -> None:
    """Keep the rows that do not come from TAFERA and replace the ones that do."""
    kept = []
    if path.exists():
        with path.open(encoding="utf-8", newline="") as file:
            kept = [
                [row[c] for c in columns]
                for row in csv.DictReader(file)
                if not row["source"].startswith(TAFERA_SOURCE)
            ]
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(columns)
        writer.writerows(kept + generated)


def _grams(value: float) -> str:
    return str(int(value)) if value == int(value) else repr(value)


def write_servings(path: Path, servings: list[Serving]) -> None:
    _rewrite(
        path,
        ["source_id", "label", "grams", "is_default", "source"],
        [[s.source_id, s.label, _grams(s.grams), int(s.is_default), s.source] for s in servings],
    )


def write_factors(path: Path, factors: list[CookingFactor]) -> None:
    _rewrite(
        path,
        ["source_id", "method", "cooked_to_raw_factor", "source"],
        [[f.source_id, f.method, _grams(f.cooked_to_raw_factor), f.source] for f in factors],
    )


def main() -> int:
    rules = load_rules(CURATED_DIR)
    servings = build_servings(CURATED_DIR / "tafera_table1.csv", rules)
    factors = build_factors(CURATED_DIR / "tafera_table2.csv", rules)
    write_servings(CURATED_DIR / "servings.csv", servings)
    write_factors(CURATED_DIR / "cooking_factors.csv", factors)
    print(f"TAFERA 2016: {len(servings)} porciones y {len(factors)} factores de cocción")
    return 0


if __name__ == "__main__":
    sys.exit(main())
