"""Build catalog.db and off.db, validate them and copy them to assets/db/.

Usage:
  uv run --directory data-pipeline python -m pipeline.build_catalog [--refresh] [--skip-golden]

Downloads are cached in raw/; --refresh downloads everything again. The files
are written to out/ and copied to assets/db/ (with manifest.json, which tells
the app the bundled versions) only when every validation passes.
--skip-golden is for development while tests/golden_tpca.csv is being filled:
the files are still copied, and the report says they were not checked against
the control sample.
"""

import argparse
import json
import shutil
import sqlite3
import sys
from contextlib import closing

from pipeline.catalog_db import write_catalog, write_off
from pipeline.curated import load_aliases, load_servings
from pipeline.fetch_off import fetch_off, read_extract
from pipeline.fetch_tpca import fetch_list
from pipeline.http_cache import CachedFetcher
from pipeline.normalize_off import normalize_products
from pipeline.normalize_tpca import consolidate_dishes, normalize_foods
from pipeline.parse_tpca import parse_page
from pipeline.paths import ASSETS_DB_DIR, CURATED_DIR, GOLDEN_PATH, OUT_DIR, RAW_DIR
from pipeline.quality_report import QualityInput, render
from pipeline.validate import (
    GoldenSampleError,
    ValidationError,
    check_counts,
    check_golden,
    check_ranges,
    check_search,
)

OUTPUT_FILES = ("catalog.db", "off.db", "manifest.json")


def run(refresh: bool = False, skip_golden: bool = False) -> None:
    fetcher = CachedFetcher(RAW_DIR, refresh=refresh)
    food_rows = [row for page in fetch_list(fetcher, "alimentos") for row in parse_page(page, "alimentos")]
    prepared_rows = [
        row for page in fetch_list(fetcher, "preparados") for row in parse_page(page, "preparados")
    ]
    check_counts(len(food_rows), len(prepared_rows))
    check_ranges(food_rows + prepared_rows)

    foods = normalize_foods(food_rows)
    dishes = consolidate_dishes(prepared_rows)
    catalog = foods + dishes.foods
    known_ids = {food.source_id for food in catalog}
    aliases = load_aliases(CURATED_DIR / "aliases.csv", known_ids)
    servings = load_servings(CURATED_DIR / "servings.csv", known_ids)

    off_rows = read_extract(fetch_off(refresh=refresh))
    off = normalize_products(off_rows)

    catalog_version = write_catalog(OUT_DIR / "catalog.db", catalog, aliases, servings)
    off_version = write_off(OUT_DIR / "off.db", off.products)
    manifest = {"catalog_version": catalog_version, "off_version": off_version}
    # newline="\n": on Windows write_text would otherwise turn "\n" into CRLF.
    (OUT_DIR / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    with closing(sqlite3.connect(OUT_DIR / "catalog.db")) as conn:
        check_search(conn)

    golden_rows = None
    golden_error = None
    if not skip_golden:
        try:
            golden_rows = check_golden(GOLDEN_PATH, catalog)
        except GoldenSampleError as error:
            golden_error = error

    report = render(
        QualityInput(
            food_rows=len(food_rows),
            prepared_rows=len(prepared_rows),
            foods=foods,
            dishes=dishes,
            group_names={food.group_code: row.group for food, row in zip(foods, food_rows)},
            off=off,
            off_rows=len(off_rows),
            golden_rows=golden_rows,
            catalog_version=catalog_version,
            off_version=off_version,
        )
    )
    (OUT_DIR / "quality-report.md").write_text(report, encoding="utf-8", newline="\n")
    if golden_error is not None:
        raise golden_error

    ASSETS_DB_DIR.mkdir(parents=True, exist_ok=True)
    for name in OUTPUT_FILES:
        shutil.copyfile(OUT_DIR / name, ASSETS_DB_DIR / name)
    print(
        f"catalog.db {catalog_version}: {len(foods)} alimentos y {len(dishes.foods)} platos\n"
        f"off.db {off_version}: {len(off.products)} productos ({len(off.excluded)} excluidos)\n"
        f"Muestra de control: {'omitida' if golden_rows is None else f'{golden_rows} filas OK'}\n"
        f"Copiados a assets/db/. Reporte: data-pipeline/out/quality-report.md"
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Genera catalog.db y off.db y los copia a assets/db/.")
    parser.add_argument("--refresh", action="store_true", help="descarga todo de nuevo")
    parser.add_argument(
        "--skip-golden",
        action="store_true",
        help="no compara con tests/golden_tpca.csv (solo mientras se llena)",
    )
    args = parser.parse_args(argv)
    try:
        run(refresh=args.refresh, skip_golden=args.skip_golden)
    except ValidationError as error:
        print(f"ERROR: {error}", file=sys.stderr)
        print("No se copió nada a assets/db/.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
