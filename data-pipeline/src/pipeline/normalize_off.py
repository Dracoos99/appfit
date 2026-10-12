"""Turn the Open Food Facts extract (raw/off/peru.parquet) into off.db products.

Nothing is estimated: energy comes only from energy-kcal (no kJ conversion),
sodium only from sodium (never from salt), and a missing value stays missing.
A product with an impossible value is a contributor's error, not a reading
error, so it is left out and listed in the report instead of stopping the build.
"""

import re
from dataclasses import dataclass
from datetime import UTC, datetime

from pipeline.records import Product

_GTIN = re.compile(r"^(\d{8}|\d{12}|\d{13})$")

# off.db column -> extract column, all per 100 g (per 100 ml for liquids).
# Open Food Facts keeps one carbohydrate value, the one on the label. Peruvian
# labels follow the US format ("Carbohidratos totales"), so it goes to total
# carbs; on imported European labels it is really the available amount.
_NUTRIENTS = {
    "energy_kcal": "energy_kcal_100g",
    "protein_g": "proteins_100g",
    "fat_g": "fat_100g",
    "carbs_total_g": "carbohydrates_100g",
    "fiber_g": "fiber_100g",
    "sugars_g": "sugars_100g",
    "sat_fat_g": "saturated_fat_100g",
}
_GRAM_LIMITED = ("protein_g", "fat_g", "carbs_total_g", "fiber_g", "sugars_g", "sat_fat_g")
# Pure fat is 900 kcal per 100 g with the Atwater factor, but its gross energy is
# about 9.4 kcal/g and some oil labels declare 929. Above 950 it is an entry error.
_MAX_KCAL = 950

# Categories of Open Food Facts (categories_tags carries every ancestor).
_BEVERAGE = "en:beverages"
_TO_PREPARE = frozenset({
    "en:beverage-preparations",
    "en:instant-beverages",
    "en:dehydrated-beverages",
    "en:dried-products-to-be-rehydrated",
    "en:syrups",
    "en:instant-coffees",
    "en:cocoa-and-chocolate-powders",
})  # fmt: skip


def _basis(row, needs_preparation: bool) -> str:
    """Liquid or solid, by the declared net content first (INACAL GP 110:2022, 4.1.2).

    Without a unit, a beverage category marks a liquid; for liquids the "100g" values
    of Open Food Facts are per 100 ml. A product to prepare keeps the basis of what is
    sold. No density is assumed anywhere.
    """
    if row["nutrition_data_per"] == "100ml" or row["product_quantity_unit"] == "ml":
        return "100ml"
    if row["product_quantity_unit"] == "g" or needs_preparation:
        return "100g"
    return "100ml" if _BEVERAGE in (row.get("categories_tags") or []) else "100g"


@dataclass(frozen=True)
class Excluded:
    code: str
    name: str | None
    reason: str


@dataclass
class NormalizedProducts:
    products: list[Product]
    excluded: list[Excluded]


def _name(entries, main_lang) -> str | None:
    texts = [(e["lang"], (e["text"] or "").strip()) for e in entries or []]
    texts = [(lang, text) for lang, text in texts if text]
    for wanted in ("es", "main"):
        for lang, text in texts:
            if lang == wanted:
                return text
    return texts[0][1] if texts else None


def _impossible(values: dict[str, float | None]) -> str | None:
    for key, value in values.items():
        if value is not None and value < 0:
            return f"{key} negativo ({value})"
    for key in _GRAM_LIMITED:
        if values[key] is not None and values[key] > 100:
            return f"{key} > 100 g por 100 g ({values[key]})"
    if values["sodium_mg"] is not None and values["sodium_mg"] > 100_000:
        return f"sodio > 100 g por 100 g ({values['sodium_mg']} mg)"
    if values["energy_kcal"] is not None and values["energy_kcal"] > _MAX_KCAL:
        return f"energía > {_MAX_KCAL} kcal ({values['energy_kcal']})"
    return None


def normalize_products(rows: list[dict]) -> NormalizedProducts:
    products: dict[str, Product] = {}
    excluded = []
    for row in rows:
        code = (row["code"] or "").strip()
        name = _name(row["product_name"], row["lang"])
        if not _GTIN.match(code):
            excluded.append(Excluded(code, name, "el código no es un GTIN (EAN-8, UPC-A o EAN-13)"))
            continue

        values = {column: row[source] for column, source in _NUTRIENTS.items()}
        sodium_g = row["sodium_100g"]
        # Unit change only; round() drops the float noise of the multiplication.
        values["sodium_mg"] = None if sodium_g is None else round(sodium_g * 1000, 6)
        reason = _impossible(values)
        if reason is not None:
            excluded.append(Excluded(code, name, reason))
            continue

        if code in products:
            raise ValueError(f"Duplicate barcode {code} in the Open Food Facts extract")
        needs_preparation = bool(_TO_PREPARE.intersection(row.get("categories_tags") or []))
        modified = row["last_modified_t"]
        products[code] = Product(
            barcode=code,
            name=name,
            brand=(row["brands"] or "").strip() or None,
            basis=_basis(row, needs_preparation),
            needs_preparation=needs_preparation,
            completeness=row["completeness"],
            last_modified=None
            if modified is None
            else datetime.fromtimestamp(modified, UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            **values,
        )
    return NormalizedProducts(
        products=[products[code] for code in sorted(products)],
        excluded=sorted(excluded, key=lambda e: e.code),
    )
