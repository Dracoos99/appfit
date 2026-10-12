"""Tests for downloading SR Legacy into raw/usda/ (docs/02-datos-alimentos.md §5)."""

import io
import zipfile

from pipeline.fetch_usda import SR_LEGACY_URL, fetch_sr_legacy
from pipeline.http_cache import CachedFetcher


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def zip_bytes() -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("FoodData_Central_sr_legacy_food_csv_2018-04/nutrient.csv", "id,name\n")
        archive.writestr("FoodData_Central_sr_legacy_food_csv_2018-04/food_nutrient.csv", "id\n")
        archive.writestr("FoodData_Central_sr_legacy_food_csv_2018-04/food.csv", "fdc_id\n")
    return buffer.getvalue()


def test_downloads_once_and_extracts_the_two_files_it_needs(tmp_path):
    requests = []

    def opener(request, timeout):
        requests.append(request.full_url)
        return FakeResponse(zip_bytes())

    fetcher = CachedFetcher(tmp_path, opener=opener, sleep=lambda _s: None)
    directory = fetch_sr_legacy(fetcher, tmp_path)
    again = fetch_sr_legacy(fetcher, tmp_path)

    assert requests == [SR_LEGACY_URL]
    assert directory == again == tmp_path / "usda"
    assert (directory / "nutrient.csv").read_text() == "id,name\n"
    assert (directory / "food_nutrient.csv").read_text() == "id\n"
    assert not (directory / "food.csv").exists()
