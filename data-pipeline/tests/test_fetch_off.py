"""Tests for the Open Food Facts extract, run against a small local Parquet file
with the same nested layout as food.parquet (product_name and nutriments are
lists of structs)."""

import duckdb

from pipeline.fetch_off import extract_peru, read_extract


def make_source(path):
    duckdb.execute(
        f"""
        COPY (
          SELECT * FROM (VALUES
            ('7750000000001',
             [{{'lang': 'es', 'text': 'Galleta'}}],
             'es', 'Marca X', ['en:peru'], ['en:snacks', 'en:biscuits'],
             [{{'name': 'energy-kcal', '100g': 440.0::FLOAT}}, {{'name': 'proteins', '100g': 9.0::FLOAT}},
              {{'name': 'sodium', '100g': 0.4::FLOAT}}, {{'name': 'salt', '100g': 1.0::FLOAT}}],
             '100g', 'g', 0.5::FLOAT, 1760140800::BIGINT),
            ('3017620422003',
             [{{'lang': 'fr', 'text': 'Pâte à tartiner'}}],
             'fr', 'Marca Y', ['en:france'], ['en:spreads'],
             [{{'name': 'energy-kcal', '100g': 539.0::FLOAT}}],
             '100g', 'g', 0.9::FLOAT, 1760140800::BIGINT)
          ) AS t(code, product_name, lang, brands, countries_tags, categories_tags, nutriments,
                 nutrition_data_per, product_quantity_unit, completeness, last_modified_t)
        ) TO '{path.as_posix()}' (FORMAT parquet)
        """
    )


def test_extracts_only_peruvian_products_with_flat_nutrients(tmp_path):
    source = tmp_path / "food.parquet"
    make_source(source)
    extract = tmp_path / "off" / "peru.parquet"

    extract_peru(duckdb.connect(), source.as_posix(), extract)
    rows = read_extract(extract)

    assert len(rows) == 1
    row = rows[0]
    assert row["code"] == "7750000000001"
    assert row["product_name"] == [{"lang": "es", "text": "Galleta"}]
    assert row["brands"] == "Marca X"
    assert row["energy_kcal_100g"] == 440.0
    assert row["proteins_100g"] == 9.0
    assert row["sodium_100g"] == 0.4  # float32 in the source, not 0.4000000059604645
    assert row["completeness"] == 0.5
    assert row["fat_100g"] is None  # not reported
    assert row["last_modified_t"] == 1760140800
    assert row["categories_tags"] == ["en:snacks", "en:biscuits"]
