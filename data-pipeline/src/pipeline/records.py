"""Rows written to catalog.db (docs/02-datos-alimentos.md §8)."""

from dataclasses import dataclass, field

# Nutritional columns of foods (and of products in off.db), per 100 g or 100 ml.
NUTRITION_COLUMNS = (
    "energy_kcal",
    "protein_g",
    "fat_g",
    "carbs_total_g",
    "carbs_avail_g",
    "fiber_g",
    "sugars_g",
    "sat_fat_g",
    "sodium_mg",
)


@dataclass
class Food:
    source: str
    source_id: str
    source_version: str
    kind: str  # 'generic' | 'dish' | 'branded'
    name: str
    group_code: str | None
    basis: str  # '100g' | '100ml'
    quality: str  # 'table' | 'menu_estimate' | 'recipe' | 'label'
    energy_kcal: float | None = None
    protein_g: float | None = None
    fat_g: float | None = None
    carbs_total_g: float | None = None
    carbs_avail_g: float | None = None
    fiber_g: float | None = None
    sugars_g: float | None = None
    sat_fat_g: float | None = None
    sodium_mg: float | None = None
    energy_kcal_min: float | None = None
    energy_kcal_max: float | None = None
    brand: str | None = None
    barcode: str | None = None
    related_source_id: str | None = None
    provenance: dict | None = None
    # Values without a column in foods (food_nutrients), keyed by INFOODS tag.
    nutrients: dict[str, float | None] = field(default_factory=dict)


@dataclass
class Product:
    """A row of products in off.db (Open Food Facts, kept apart by its licence)."""

    barcode: str
    name: str | None
    brand: str | None
    basis: str  # '100g' | '100ml'
    completeness: float | None
    last_modified: str | None  # ISO 8601, UTC
    # Sold to be prepared (powder, concentrate, dried): its warnings would apply to the
    # prepared product (INACAL GP 110:2022, 4.1.4), so the app does not compute them.
    needs_preparation: bool = False
    energy_kcal: float | None = None
    protein_g: float | None = None
    fat_g: float | None = None
    carbs_total_g: float | None = None
    carbs_avail_g: float | None = None
    fiber_g: float | None = None
    sugars_g: float | None = None
    sat_fat_g: float | None = None
    sodium_mg: float | None = None
