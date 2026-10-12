"""The real TAFERA 2016 PDF against the 40 rows the owner checked by hand (docs/02 §3).

tafera_sample.csv holds 20 rows of table I and 20 of table II, chosen across both
tables and compared with the printed PDF by the owner on 12 October 2026. The test
needs the PDF in raw/ (python -m pipeline.extract_tafera downloads it) and is skipped
without it. Only the sample pages are read, to keep it fast.
"""

import csv
from pathlib import Path

import pytest

from pipeline.paths import RAW_DIR
from pipeline.tafera import PDF_CACHE_NAME, layout_of, parse_table1, parse_table2

PDF = RAW_DIR / PDF_CACHE_NAME
SAMPLE = Path(__file__).with_name("tafera_sample.csv")

pytestmark = pytest.mark.skipif(not PDF.exists(), reason="TAFERA PDF not in raw/")


@pytest.fixture(scope="module")
def sample_pages():
    import pdfplumber

    rows = list(csv.DictReader(SAMPLE.open(encoding="utf-8", newline="")))
    pages = {int(row["page"]) for row in rows}
    with pdfplumber.open(PDF) as pdf:
        layouts = {n: layout_of(n, pdf.pages[n - 1]) for n in pages}
    return rows, layouts


def test_table_i_matches_the_sample(sample_pages):
    rows, layouts = sample_pages
    expected = [r for r in rows if r["table"] == "I"]
    assert len(expected) == 20
    for row in expected:
        found = [r for r in parse_table1(layouts[int(row["page"])]) if r.code == row["code"]]
        assert [(r.food, r.unit, r.net_g) for r in found] == [
            (row["food"], row["measure"], float(row["value"]))
        ], row["code"]


def test_table_ii_matches_the_sample(sample_pages):
    rows, layouts = sample_pages
    expected = [r for r in rows if r["table"] == "II"]
    assert len(expected) == 20
    for row in expected:
        found = [
            r.factor
            for r in parse_table2(layouts[int(row["page"])])
            if (r.group, r.food, r.method) == (row["group"], row["food"], row["measure"])
        ]
        assert found == [float(row["value"])], row
