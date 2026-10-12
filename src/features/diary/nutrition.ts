// Values of diary entries and day totals (CLAUDE.md, domain rules): a NULL is "sin dato",
// never added as zero, and a total that misses any entry's value is partial.

export const NUTRIENT_KEYS = [
  'energyKcal',
  'proteinG',
  'fatG',
  'carbsTotalG',
  'carbsAvailG',
  'fiberG',
  'sugarsG',
  'satFatG',
  'sodiumMg',
] as const;

export type NutrientKey = (typeof NUTRIENT_KEYS)[number];
export type NutritionValues = Record<NutrientKey, number | null>;

/** What an entry needs to be valued: its copied values, its basis and its amount. */
export type ValuedEntry = NutritionValues & {
  basis: '100g' | '100ml' | 'entry';
  /** Grams for 100g, milliliters for 100ml, null for a quick entry. */
  amount: number | null;
};

/** The values of one entry: per-100 values times the amount, or as they are for a quick entry. */
export function entryValues(entry: ValuedEntry): NutritionValues {
  const factor = entry.basis === 'entry' ? 1 : entry.amount === null ? null : entry.amount / 100;
  const values = {} as NutritionValues;
  for (const key of NUTRIENT_KEYS) {
    const value = entry[key];
    values[key] = value === null || factor === null ? null : value * factor;
  }
  return values;
}

/**
 * Sum of the present values. `partial` when some entries lack the value; `value` is null
 * ("sin dato") when entries exist but none has it. No rounding: that happens on display.
 */
export type Total = { value: number | null; partial: boolean };

export function sumValues(entries: ValuedEntry[]): Record<NutrientKey, Total> {
  const totals = {} as Record<NutrientKey, Total>;
  const valued = entries.map(entryValues);
  for (const key of NUTRIENT_KEYS) {
    const present = valued.map((values) => values[key]).filter((v): v is number => v !== null);
    const missing = valued.length - present.length;
    totals[key] =
      present.length === 0 && missing > 0
        ? { value: null, partial: false }
        : { value: present.reduce((sum, v) => sum + v, 0), partial: missing > 0 };
  }
  return totals;
}
