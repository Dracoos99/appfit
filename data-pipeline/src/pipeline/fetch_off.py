"""Extract the Peruvian products of Open Food Facts into raw/off/peru.parquet.

Source: the official Parquet export on Hugging Face (about 8 GB, updated twice a
day). DuckDB reads it remotely and only fetches the columns and row groups it
needs (~375 MB). Hugging Face limits requests to its /resolve/ URL, so the
redirect is resolved once and DuckDB reads from the CDN URL it points to.
"""

import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import duckdb

from pipeline.http_cache import USER_AGENT
from pipeline.paths import RAW_DIR

PARQUET_URL = (
    "https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet"
)
EXTRACT_PATH = RAW_DIR / "off" / "peru.parquet"

# Extract column -> Open Food Facts nutrient name. "100g" is already normalised
# (g, kcal); for liquids it means per 100 ml. Values go through VARCHAR so a
# float32 0.4 stays 0.4 instead of becoming 0.4000000059604645.
NUTRIENTS = {
    "energy_kcal_100g": "energy-kcal",
    "proteins_100g": "proteins",
    "fat_100g": "fat",
    "carbohydrates_100g": "carbohydrates",
    "fiber_100g": "fiber",
    "sugars_100g": "sugars",
    "saturated_fat_100g": "saturated-fat",
    "sodium_100g": "sodium",
}


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def resolve_cdn_url(url: str) -> str:
    request = urllib.request.Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
    try:
        urllib.request.build_opener(_NoRedirect).open(request, timeout=60)
    except urllib.error.HTTPError as error:
        if error.code in (301, 302, 303, 307, 308):
            return urllib.parse.urljoin(url, error.headers["Location"])
        raise
    return url  # no redirect


def _sql_string(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def extract_peru(con: duckdb.DuckDBPyConnection, source: str, dest: Path) -> None:
    nutrients = ",\n".join(
        f"CAST(CAST(list_extract(list_filter(nutriments, x -> x.name = {_sql_string(name)}), 1)"
        f".\"100g\" AS VARCHAR) AS DOUBLE) AS {column}"
        for column, name in NUTRIENTS.items()
    )
    dest.parent.mkdir(parents=True, exist_ok=True)
    partial = dest.with_name(dest.name + ".part")
    con.execute(
        f"""
        COPY (
          SELECT code, product_name, lang, brands, nutrition_data_per, product_quantity_unit,
                 categories_tags,
                 CAST(CAST(completeness AS VARCHAR) AS DOUBLE) AS completeness,
                 last_modified_t,
                 {nutrients}
          FROM read_parquet({_sql_string(source)})
          WHERE list_contains(countries_tags, 'en:peru')
          ORDER BY code
        ) TO {_sql_string(partial.as_posix())} (FORMAT parquet)
        """
    )
    partial.replace(dest)


def read_extract(path: Path) -> list[dict]:
    con = duckdb.connect()
    result = con.execute(f"SELECT * FROM read_parquet({_sql_string(path.as_posix())})")
    columns = [description[0] for description in result.description]
    return [dict(zip(columns, row)) for row in result.fetchall()]


def fetch_off(refresh: bool = False) -> Path:
    """Return the cached extract, downloading it first if needed."""
    if EXTRACT_PATH.exists() and not refresh:
        return EXTRACT_PATH
    con = duckdb.connect(config={"custom_user_agent": USER_AGENT})
    con.execute("SET allow_asterisks_in_http_paths = true")  # the CDN URL contains '*'
    extract_peru(con, resolve_cdn_url(PARQUET_URL), EXTRACT_PATH)
    return EXTRACT_PATH
