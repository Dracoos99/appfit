"""Render out/quality-report.md (docs/02-datos-alimentos.md §10).

The report lists what the build found without correcting anything: coverage,
energy incoherences, duplicates, variable dishes, imputed foods, excluded
Open Food Facts products and the full list of group S dishes.
"""

from dataclasses import dataclass

from pipeline.normalize_off import NormalizedProducts
from pipeline.normalize_tpca import ConsolidatedDishes, is_high_variability
from pipeline.records import NUTRITION_COLUMNS, Food
from pipeline.validate import (
    ENERGY_TOLERANCE,
    EXPECTED_DISHES,
    coverage,
    duplicate_names,
    energy_coherence,
)

DISH_GROUPS = {
    "SE": "Entradas",
    "SS": "Segundos",
    "SR": "Refrescos",
    "SB": "Bebidas de desayuno",
    "SP": "Postres",
}
REPORT_COLUMNS = ("energy_kcal", "protein_g", "fat_g", "carbs_total_g", "carbs_avail_g",
                  "fiber_g", "sodium_mg")  # fmt: skip


@dataclass
class QualityInput:
    food_rows: int
    prepared_rows: int
    foods: list[Food]
    dishes: ConsolidatedDishes
    group_names: dict[str, str]
    off: NormalizedProducts
    off_rows: int
    golden_rows: int | None  # None when the control sample was skipped
    catalog_version: str
    off_version: str


def _pct(part: int, total: int) -> str:
    return f"{100 * part / total:.1f} %" if total else "—"


def _num(value: float | None) -> str:
    if value is None:
        return "sin dato"
    return f"{value:g}"


def _table(header: list[str], rows: list[list[str]]) -> list[str]:
    lines = ["| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
    lines += ["| " + " | ".join(str(cell) for cell in row) + " |" for row in rows]
    return lines


def _coverage_section(title: str, foods: list[Food], group_label) -> list[str]:
    result = coverage(foods)
    lines = [f"### {title} ({result.total})", ""]
    lines += _table(
        ["Nutriente", "Sin dato", "%"],
        [[c, result.missing[c], _pct(result.missing[c], result.total)] for c in NUTRITION_COLUMNS],
    )
    lines += ["", "Porcentaje sin dato por grupo:", ""]
    rows = []
    for group, count in result.count_by_group.items():
        missing = result.missing_by_group[group]
        rows.append([group_label(group), count] + [_pct(missing[c], count) for c in REPORT_COLUMNS])
    lines += _table(["Grupo", "Alimentos", *REPORT_COLUMNS], rows)
    return lines + [""]


def render(data: QualityInput) -> str:
    dishes = data.dishes.foods
    catalog = data.foods + dishes

    def group_label(code: str) -> str:
        name = data.group_names.get(code) or DISH_GROUPS.get(code, "")
        return f"{code} {name}".strip()

    survey = [d for d in dishes if d.quality == "menu_estimate"]
    lines = [
        "# Reporte de calidad del catálogo",
        "",
        "Generado por `pipeline.build_catalog`. Lista lo encontrado sin corregir nada.",
        "",
        "## Resumen",
        "",
        f"- TPCA, alimentos: {data.food_rows} filas leídas (se esperan 1125).",
        f"- TPCA, preparados: {data.prepared_rows} filas leídas (se esperan 1103), "
        f"{len(dishes)} platos tras consolidar los estratos (se esperan {EXPECTED_DISHES}"
        f"{'' if len(dishes) == EXPECTED_DISHES else ': REVISAR'}). "
        f"{len(survey)} estimados de menú y {len(dishes) - len(survey)} de laboratorio.",
        f"- Open Food Facts: {data.off_rows} productos de Perú en el extracto, "
        f"{len(data.off.products)} en off.db y {len(data.off.excluded)} excluidos.",
        "- Muestra de control: "
        + (
            "omitida (--skip-golden). Este catálogo no está validado contra el PDF."
            if data.golden_rows is None
            else f"{data.golden_rows} filas, todas coinciden."
        ),
        f"- Versiones: catalog `{data.catalog_version}`, off `{data.off_version}`.",
        "",
        "## Cobertura",
        "",
        "Las TPCA no traen azúcares ni grasa saturada, por eso figuran sin dato en todo el catálogo.",
        "",
    ]
    lines += _coverage_section("Alimentos genéricos", data.foods, group_label)
    lines += _coverage_section("Platos del grupo S", dishes, group_label)

    checked = [(food, energy_coherence(food)) for food in catalog]
    skipped = sum(1 for _food, result in checked if result is None)
    flagged = [(f, r) for f, r in checked if r is not None and r.difference > ENERGY_TOLERANCE]
    flagged.sort(key=lambda item: -item[1].difference)
    lines += [
        f"## Coherencia energética (diferencia mayor al {ENERGY_TOLERANCE:.0%})",
        "",
        "kcal declaradas contra 4 × proteína + 4 × carbohidratos disponibles + 9 × grasa + "
        "2 × fibra (sin disponibles, totales − fibra). No se corrige ningún valor. "
        f"{len(flagged)} con diferencia mayor; {skipped} sin comprobar por falta de algún término.",
        "",
    ]
    lines += _table(
        ["Código", "Nombre", "kcal declaradas", "kcal calculadas", "Diferencia"],
        [[f.source_id, f.name, _num(r.declared), f"{r.computed:.1f}", _pct(r.difference, 1)]
         for f, r in flagged],
    )  # fmt: skip

    by_id = {food.source_id: food for food in catalog}
    duplicates = duplicate_names(catalog)
    lines += ["", f"## Nombres duplicados ({len(duplicates)})", ""]
    lines += [
        "- " + ", ".join(f"{i} {by_id[i].name}" for i in group) for group in duplicates
    ] or ["Ninguno."]
    lines += ["", "Códigos de barras duplicados: ninguno (es la clave de off.db)."]

    variable = [d for d in survey if is_high_variability(d.energy_kcal_min, d.energy_kcal_max)]
    lines += ["", f"## Platos de alta variabilidad ({len(variable)})", "",
              "El máximo de energía entre estratos supera el doble del mínimo.", ""]  # fmt: skip
    lines += _table(
        ["Código", "Nombre", "kcal mín.", "kcal mediana", "kcal máx."],
        [[d.source_id, d.name, _num(d.energy_kcal_min), _num(d.energy_kcal), _num(d.energy_kcal_max)]
         for d in variable],
    )  # fmt: skip

    lines += ["", "## Grafías distintas del mismo plato", ""]
    lines += [
        f"- {code}: se usa «{names[0]}»; también «{'», «'.join(names[1:])}»"
        for code, names in data.dishes.name_variants.items()
    ] or ["Ninguna."]

    imputed = [f for f in catalog if f.provenance and "origin" in f.provenance]
    lines += ["", f"## Valores tomados de otras tablas o de análisis químico ({len(imputed)})", "",
              "Según la marca del nombre y la leyenda del PDF.", ""]  # fmt: skip
    lines += _table(
        ["Código", "Nombre", "Marca", "Origen"],
        [[f.source_id, f.name, f.provenance["tpca_note"], f.provenance["origin"]] for f in imputed],
    )

    lines += ["", "## Open Food Facts", ""]
    products = data.off.products
    core = sum(
        all(getattr(p, c) is not None for c in ("energy_kcal", "protein_g", "fat_g", "carbs_total_g"))
        for p in products
    )
    off_rows = [["kcal, proteína, grasa y carbohidratos", core, _pct(core, len(products))]]
    for column in NUTRITION_COLUMNS:
        present = sum(getattr(p, column) is not None for p in products)
        off_rows.append([column, present, _pct(present, len(products))])
    unnamed = sum(p.name is None for p in products)
    off_rows.append(["con nombre", len(products) - unnamed, _pct(len(products) - unnamed, len(products))])
    liquids = sum(p.basis == "100ml" for p in products)
    off_rows.append(["por 100 ml (bebidas)", liquids, _pct(liquids, len(products))])
    to_prepare = sum(p.needs_preparation for p in products)
    off_rows.append(["para preparar (sin octógonos)", to_prepare, _pct(to_prepare, len(products))])
    lines += _table(["Dato presente", "Productos", "%"], off_rows)
    lines += ["", f"Excluidos ({len(data.off.excluded)}):", ""]
    lines += _table(
        ["Código", "Nombre", "Motivo"],
        [[e.code, e.name or "", e.reason] for e in data.off.excluded],
    )

    lines += ["", f"## Grupo S: los {len(dishes)} platos", ""]
    lines += _table(
        ["Código", "Nombre", "Estratos", "kcal (mediana)", "Rango", "Calidad"],
        [[d.source_id, d.name,
          "".join((d.provenance or {}).get("strata", [])) or "laboratorio",
          _num(d.energy_kcal),
          "" if d.energy_kcal_min is None else f"{d.energy_kcal_min:g}–{d.energy_kcal_max:g}",
          d.quality] for d in dishes],
    )  # fmt: skip
    return "\n".join(lines) + "\n"
