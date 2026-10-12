import { OCTAGON_THRESHOLDS } from './octagon-rules';

export type OctagonNutrient = keyof typeof OCTAGON_THRESHOLDS;
/** `unknown`: the value is missing, so the octagon cannot be calculated. */
export type OctagonStatus = 'high' | 'ok' | 'unknown' | 'not_applicable';

export type OctagonInput = {
  basis: '100g' | '100ml';
  /** Powder or concentrate: GP 110 (4.1.4) evaluates it prepared, and the label is not. */
  needsPreparation: boolean;
  values: { sodiumMg: number | null; sugarsG: number | null; satFatG: number | null };
};

export const OCTAGON_NUTRIENTS: readonly OctagonNutrient[] = ['sodium', 'sugars', 'satFat'];

/** The warnings of Ley 30021 that a product's label values would carry (docs/02 §4). */
export function octagons(food: OctagonInput): Record<OctagonNutrient, OctagonStatus> {
  const value: Record<OctagonNutrient, number | null> = {
    sodium: food.values.sodiumMg,
    sugars: food.values.sugarsG,
    satFat: food.values.satFatG,
  };
  const status = (nutrient: OctagonNutrient): OctagonStatus => {
    if (food.needsPreparation) return 'not_applicable';
    const amount = value[nutrient];
    if (amount === null) return 'unknown';
    return amount >= OCTAGON_THRESHOLDS[nutrient][food.basis] ? 'high' : 'ok';
  };
  return { sodium: status('sodium'), sugars: status('sugars'), satFat: status('satFat') };
}
