"""Download the two TPCA lists from the INS website into the cache.

The site serves 100 rows per page with ?page=0..N. The first page says how many
rows there are ("Mostrando 1 - 100 de 1125"), which sets the number of pages.
robots.txt allows both lists (checked on 2026-10-11).
"""

import math
import re

BASE_URL = "https://tablasperuanas.ins.gob.pe"
LIST_PATHS = {
    "alimentos": "/lista-alimentos",
    "preparados": "/lista-alimentos-preparados",
}
ROWS_PER_PAGE = 100

_TOTAL = re.compile(r"Mostrando\s+\d+\s*-\s*\d+\s+de\s+(\d+)")


def page_url(list_name: str, page: int) -> str:
    return f"{BASE_URL}{LIST_PATHS[list_name]}?page={page}"


def read_total(html: str) -> int:
    match = _TOTAL.search(html)
    if match is None:
        raise ValueError("Results header 'Mostrando X - Y de N' not found")
    return int(match.group(1))


def fetch_list(fetcher, list_name: str) -> list[str]:
    """Return the HTML of every page of a list, using the fetcher's cache."""

    def get(page: int) -> str:
        cache_name = f"tpca/{list_name}-p{page:02d}.html"
        return fetcher.fetch(page_url(list_name, page), cache_name).decode("utf-8")

    first = get(0)
    pages = math.ceil(read_total(first) / ROWS_PER_PAGE)
    return [first] + [get(page) for page in range(1, pages)]
