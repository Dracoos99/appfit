"""Tests for downloading TAFERA 2016 and writing its two tables to curated/ (docs/02 §3)."""

import csv
import hashlib
import io

import pytest

from pipeline import tafera
from pipeline.extract_tafera import write_table1, write_table2
from pipeline.http_cache import CachedFetcher
from pipeline.tafera import FactorRow, ServingRow, fetch_pdf


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def test_downloads_the_pdf_once_and_checks_it_is_the_reviewed_copy(tmp_path, monkeypatch):
    body = b"%PDF-1.5 TAFERA"
    monkeypatch.setattr(tafera, "TAFERA_MD5", hashlib.md5(body).hexdigest())
    requests = []

    def opener(request, timeout):
        requests.append(request.full_url)
        return FakeResponse(body)

    fetcher = CachedFetcher(tmp_path, opener=opener, sleep=lambda _s: None)
    path = fetch_pdf(fetcher)
    assert fetch_pdf(fetcher) == path == tmp_path / tafera.PDF_CACHE_NAME
    assert requests == [tafera.TAFERA_URL]
    assert path.read_bytes() == body


def test_a_different_file_stops_the_extraction(tmp_path):
    fetcher = CachedFetcher(
        tmp_path, opener=lambda request, timeout: FakeResponse(b"other"), sleep=lambda _s: None
    )
    with pytest.raises(ValueError, match="MD5"):
        fetch_pdf(fetcher)


def read(path):
    with path.open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def test_writes_table_i_with_page_code_and_notes(tmp_path):
    rows = [
        ServingRow(13, "1-1", "Arroz blanco corriente", "", "Taza de acero al ras", "", 203.8, "", 731.0, None, 100.0, False),
        ServingRow(30, "3-6", "Ciruela peruana", "", "Unidad pequeña", "", 8.2, "ε", None, 11.5, 71.0, True),
    ]
    path = tmp_path / "tafera_table1.csv"
    write_table1(path, rows)
    assert read(path) == [
        {"page": "13", "code": "1-1", "food": "Arroz blanco corriente", "food_notes": "",
         "unit": "Taza de acero al ras", "unit_notes": "", "net_g": "203.8", "net_notes": "",
         "kcal": "731", "gross_g": "", "edible_pct": "100", "from_1985": "0"},
        {"page": "30", "code": "3-6", "food": "Ciruela peruana", "food_notes": "",
         "unit": "Unidad pequeña", "unit_notes": "", "net_g": "8.2", "net_notes": "ε",
         "kcal": "", "gross_g": "11.5", "edible_pct": "71", "from_1985": "1"},
    ]


def test_writes_table_ii_with_page_and_group(tmp_path):
    rows = [FactorRow(80, "RES", "Carne", "", "Sancochado", 1.83, False)]
    path = tmp_path / "tafera_table2.csv"
    write_table2(path, rows)
    assert read(path) == [
        {"page": "80", "group": "RES", "food": "Carne", "food_notes": "", "method": "Sancochado",
         "factor": "1.83", "from_1985": "0"}
    ]
