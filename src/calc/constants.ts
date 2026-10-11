import type { ActivityLevel, GoalType, Sex } from './types';

// docs/03-motor-calculo.md §4.
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
  very_high: 1.9,
};

// §5: rates as % of current weight per week, and the default of each goal.
export const GOAL_RATES: Record<GoalType, readonly number[]> = {
  deficit: [0.25, 0.5, 0.75, 1.0],
  maintenance: [],
  surplus: [0.1, 0.25, 0.5],
  recomposition: [],
};
export const DEFAULT_RATES: Partial<Record<GoalType, number>> = { deficit: 0.5, surplus: 0.25 };

export const KCAL_PER_KG = 7700;
export const RECOMPOSITION_FACTOR = 0.9;

// §6: safety limits.
export const MIN_AGE = 18;
export const UNDERWEIGHT_BMI = 18.5;
export const MAX_DEFICIT_SHARE = 0.25;
export const MAX_SURPLUS_SHARE = 0.2;
export const CALORIE_FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };
export const AGE_NOTE_ABOVE = 80;

// §2: input ranges.
export const HEIGHT_RANGE_CM = { min: 120, max: 230 } as const;
export const WEIGHT_RANGE_KG = { min: 30, max: 300 } as const;
export const BODY_FAT_RANGE_PCT = { min: 3, max: 60 } as const;

// §7: macronutrients.
export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9, alcohol: 7 } as const;
export const REFERENCE_BMI = 25;
export const PROTEIN_G_PER_KG: Record<GoalType, number> = {
  deficit: 2.0,
  maintenance: 1.6,
  surplus: 1.8,
  recomposition: 2.0,
};
export const PROTEIN_G_PER_KG_RANGE = { min: 1.2, max: 3.0 } as const;
export const FAT_SHARE = 0.25;
export const MIN_FAT_G_PER_KG = 0.6;
export const FIBER_G_PER_1000_KCAL = 14;
export const DEFAULT_WATER_GOAL_ML = 2000;
