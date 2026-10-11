"""Load the hand-maintained CSV files in curated/ (docs/02-datos-alimentos.md §10).

Every row needs a non-empty `source`. A `source_id` is either a TPCA code that
exists in the catalog (A12, SE25) or an own id with a type prefix
(dish-lomo-saltado, prod-7750000000000). Anything else stops the pipeline.
"""

import csv
import re
from dataclasses import dataclass
from pathlib import Path

CURATED_PREFIXES = ("dish-", "prod-")
_TPCA_CODE = re.compile(r"^[A-Z]{1,2}\d+$")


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
