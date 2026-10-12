"""Tests for turning the Open Food Facts extract into off.db products."""

import pytest

from pipeline.normalize_off import normalize_products


def off_row(**overrides):
    row = {
        "code": "7751271011003",
        "product_name": [{"lang": "es", "text": "Galleta de soda"}],
        "lang": "es",
        "brands": "Marca X",
        "nutrition_data_per": "100g",
        "product_quantity_unit": "g",
        "categories_tags": None,
        "completeness": 0.5,
        "last_modified_t": 1760140800,  # 2025-10-11T00:00:00Z
        "energy_kcal_100g": 440.0,
        "proteins_100g": 9.0,
        "fat_100g": 15.0,
        "carbohydrates_100g": 68.0,
        "fiber_100g": 2.5,
        "sugars_100g": 4.0,
        "saturated_fat_100g": 6.0,
        "sodium_100g": 0.4,
    }
    return row | overrides


def test_maps_the_fields_of_a_product():
    [product] = normalize_products([off_row()]).products

    assert product.barcode == "7751271011003"
    assert product.name == "Galleta de soda"
    assert product.brand == "Marca X"
    assert product.basis == "100g"
    assert product.energy_kcal == 440.0
    assert product.protein_g == 9.0
    assert product.fat_g == 15.0
    assert product.fiber_g == 2.5
    assert product.sugars_g == 4.0
    assert product.sat_fat_g == 6.0
    assert product.completeness == 0.5
    assert product.last_modified == "2025-10-11T00:00:00Z"


def test_carbohydrates_go_to_total_carbs():
    [product] = normalize_products([off_row()]).products

    assert product.carbs_total_g == 68.0
    assert product.carbs_avail_g is None


def test_sodium_is_converted_from_grams_to_milligrams():
    [product] = normalize_products([off_row(sodium_100g=0.123)]).products

    assert product.sodium_mg == 123.0


def test_missing_values_stay_missing():
    [product] = normalize_products([off_row(energy_kcal_100g=None, sodium_100g=None)]).products

    assert product.energy_kcal is None
    assert product.sodium_mg is None


@pytest.mark.parametrize(
    ("names", "lang", "expected"),
    [
        ([{"lang": "en", "text": "Soda crackers"}, {"lang": "es", "text": "Galleta"}], "en", "Galleta"),
        ([{"lang": "main", "text": "Galleta main"}, {"lang": "en", "text": "Cracker"}], "es", "Galleta main"),
        ([{"lang": "en", "text": "  "}, {"lang": "pt", "text": "Bolacha"}], "pt", "Bolacha"),
        ([{"lang": "es", "text": " "}], "es", None),
        (None, None, None),
    ],
)
def test_name_prefers_spanish_then_main_then_any(names, lang, expected):
    [product] = normalize_products([off_row(product_name=names, lang=lang)]).products

    assert product.name == expected


@pytest.mark.parametrize(
    ("per", "unit", "categories", "expected"),
    [
        ("100g", "g", None, "100g"),
        ("100ml", None, None, "100ml"),
        ("serving", "ml", None, "100ml"),
        (None, None, None, "100g"),
        # Without a declared unit, a beverage category says it is a liquid; for liquids
        # Open Food Facts' "100g" values are per 100 ml.
        (None, None, ["en:beverages", "en:sodas"], "100ml"),
        ("100g", None, ["en:beverages"], "100ml"),
        # A net content declared in grams is a solid (INACAL GP 110:2022, 4.1.2).
        (None, "g", ["en:beverages", "en:drinkable-yogurts"], "100g"),
        # A product to prepare keeps the basis of what is sold.
        (None, None, ["en:beverages", "en:instant-beverages"], "100g"),
    ],
)
def test_basis(per, unit, categories, expected):
    row = off_row(nutrition_data_per=per, product_quantity_unit=unit, categories_tags=categories)
    [product] = normalize_products([row]).products

    assert product.basis == expected


@pytest.mark.parametrize(
    ("categories", "expected"),
    [
        (["en:beverages", "en:instant-beverages"], True),
        (["en:dried-products-to-be-rehydrated", "en:instant-noodles"], True),
        (["en:syrups"], True),
        (["en:cocoa-and-chocolate-powders"], True),
        (["en:beverages", "en:sodas"], False),
        (None, False),
    ],
)
def test_marks_products_to_prepare(categories, expected):
    [product] = normalize_products([off_row(categories_tags=categories)]).products

    assert product.needs_preparation is expected


@pytest.mark.parametrize("code", ["12345678", "012345678905", "7751271011003"])
def test_accepts_gtin_codes(code):
    assert normalize_products([off_row(code=code)]).products[0].barcode == code


@pytest.mark.parametrize("code", ["12345678901234", "abc", "1234"])
def test_excludes_codes_that_are_not_gtin(code):
    result = normalize_products([off_row(code=code)])

    assert result.products == []
    assert result.excluded[0].code == code
    assert "GTIN" in result.excluded[0].reason


@pytest.mark.parametrize(
    "overrides",
    [{"fat_100g": 120.0}, {"energy_kcal_100g": 1050.0}, {"proteins_100g": -1.0}, {"sodium_100g": 101.0}],
)
def test_excludes_products_with_impossible_values(overrides):
    result = normalize_products([off_row(**overrides)])

    assert result.products == []
    assert len(result.excluded) == 1


def test_keeps_an_oil_label_slightly_above_900_kcal():
    [product] = normalize_products([off_row(energy_kcal_100g=929.0, fat_100g=100.0)]).products

    assert product.energy_kcal == 929.0


def test_products_are_sorted_by_barcode():
    result = normalize_products([off_row(code="7750000000002"), off_row(code="7750000000001")])

    assert [p.barcode for p in result.products] == ["7750000000001", "7750000000002"]


def test_rejects_duplicate_barcodes():
    with pytest.raises(ValueError):
        normalize_products([off_row(), off_row()])
