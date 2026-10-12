// "Sugerencia de recalcular" (docs/04, phase 5): when the weight moved more than 2 % from the
// weight the goal was calculated with (goals.input_weight_kg). It compares the trend, not one
// day's weight, which moves with water from one day to the next.

export const RECALC_THRESHOLD_PCT = 2;

export function recalcSuggestion(input: { trendKg: number | null; goalWeightKg: number }): {
  suggest: boolean;
  /** Change from the goal weight, in percent; negative when it went down. */
  changePct: number | null;
} {
  if (input.trendKg === null) return { suggest: false, changePct: null };
  const changePct = (100 * (input.trendKg - input.goalWeightKg)) / input.goalWeightKg;
  // Rounded to 9 decimals so 78.4 kg against 80 kg is exactly 2 %, not 2.0000000001 %.
  const size = Math.round(Math.abs(changePct) * 1e9) / 1e9;
  return { suggest: size > RECALC_THRESHOLD_PCT, changePct };
}
