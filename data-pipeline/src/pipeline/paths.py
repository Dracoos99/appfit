"""Locations used by the pipeline, relative to this package."""

from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = PIPELINE_DIR.parent

RAW_DIR = PIPELINE_DIR / "raw"  # download cache, not in git
OUT_DIR = PIPELINE_DIR / "out"  # fresh build output, not in git
CURATED_DIR = PIPELINE_DIR / "curated"
GOLDEN_PATH = PIPELINE_DIR / "tests" / "golden_tpca.csv"
ASSETS_DB_DIR = REPO_ROOT / "assets" / "db"
