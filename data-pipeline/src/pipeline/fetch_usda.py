"""Download USDA FoodData Central SR Legacy (CC0) into raw/usda/.

Only the two files that usda.py reads are extracted from the zip. The download goes
through the cache, so it happens once; --refresh asks for it again.
"""

import io
import zipfile
from pathlib import Path

from pipeline.http_cache import CachedFetcher

# SR Legacy, April 2018 release (frozen since then). Verify the address on
# https://fdc.nal.usda.gov/download-datasets before the first download.
SR_LEGACY_URL = (
    "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip"
)
NEEDED = ("nutrient.csv", "food_nutrient.csv")


def fetch_sr_legacy(fetcher: CachedFetcher, raw_dir: Path) -> Path:
    """The folder with nutrient.csv and food_nutrient.csv of SR Legacy."""
    directory = raw_dir / "usda"
    body = fetcher.fetch(SR_LEGACY_URL, "usda/sr_legacy.zip")
    if all((directory / name).exists() for name in NEEDED) and not fetcher.refresh:
        return directory
    directory.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(body)) as archive:
        for member in archive.namelist():
            name = member.rsplit("/", 1)[-1]
            if name in NEEDED:
                (directory / name).write_bytes(archive.read(member))
    return directory
