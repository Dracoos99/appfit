export const AMOUNT_SHORTCUTS = [50, 100, 150, 200] as const;

/**
 * The amount a food starts with: the last one used, then its default serving, then the
 * serving on the label of an own product (g or ml), then 100.
 */
export function initialAmount(input: {
  lastAmount: number | null;
  defaultServingGrams: number | null;
  labelServing?: number | null;
}): number {
  return input.lastAmount ?? input.defaultServingGrams ?? input.labelServing ?? 100;
}
