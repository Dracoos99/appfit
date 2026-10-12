// The only place with the thresholds of the octagons (Ley 30021, "ALTO EN …").
//
// Source: Manual de Advertencias Publicitarias, DS 017-2017-SA, Art. 4, second phase, in
// force since 17 September 2021, with the criterion "greater than or equal to". Liquid or
// solid by the declared net content (INACAL GP 110:2022, 4.1.2), which is the `basis` of
// the product. Sugar is total sugar (DS 012-2018-SA). Verified on 11 October 2026: the
// 2022 draft that moved to values per 100 kcal (RM 526-2022/MINSA) was not approved, and
// any change must be announced 12 months ahead. Details in docs/02-datos-alimentos.md §4.

export const OCTAGON_RULES_VERIFIED = '2026-10-11';

/** Thresholds per 100 g for solids and per 100 ml for beverages. */
export const OCTAGON_THRESHOLDS = {
  sodium: { '100g': 400, '100ml': 100 }, // mg
  sugars: { '100g': 10, '100ml': 5 }, // g
  satFat: { '100g': 4, '100ml': 3 }, // g
} as const;
