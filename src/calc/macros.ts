import {
  FAT_SHARE,
  FIBER_G_PER_1000_KCAL,
  KCAL_PER_G,
  MIN_FAT_G_PER_KG,
  PROTEIN_G_PER_KG,
  PROTEIN_G_PER_KG_RANGE,
  REFERENCE_BMI,
} from './constants';
import type { GoalType } from './types';

export type MacroError =
  'protein_out_of_range' | 'negative_carbs' | 'percentages_not_100' | 'negative_value';

export type Macros = { proteinG: number; fatG: number; carbsG: number; fiberG: number };

export type MacroResult<Extra = object> =
  ({ status: 'ok' } & Macros & Extra) | { status: 'invalid'; reason: MacroError };

/** The smaller of the current weight and the weight at a BMI of 25 (docs/03 §7). */
export function referenceWeight(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return Math.min(weightKg, REFERENCE_BMI * heightM * heightM);
}

export function fiberGoal(targetKcal: number): number {
  return (FIBER_G_PER_1000_KCAL * targetKcal) / 1000;
}

/** Automatic mode: protein per kg of reference weight, fat 25 % (with a minimum), carbs the rest. */
export function autoMacros(input: {
  targetKcal: number;
  goalType: GoalType;
  weightKg: number;
  heightCm: number;
  proteinGPerKg?: number;
}): MacroResult<{ proteinGPerKg: number; referenceWeightKg: number }> {
  const proteinGPerKg = input.proteinGPerKg ?? PROTEIN_G_PER_KG[input.goalType];
  if (proteinGPerKg < PROTEIN_G_PER_KG_RANGE.min || proteinGPerKg > PROTEIN_G_PER_KG_RANGE.max) {
    return { status: 'invalid', reason: 'protein_out_of_range' };
  }
  const referenceWeightKg = referenceWeight(input.weightKg, input.heightCm);
  const proteinG = proteinGPerKg * referenceWeightKg;
  const fatG = Math.max(
    (FAT_SHARE * input.targetKcal) / KCAL_PER_G.fat,
    MIN_FAT_G_PER_KG * referenceWeightKg,
  );
  const carbsG =
    (input.targetKcal - KCAL_PER_G.protein * proteinG - KCAL_PER_G.fat * fatG) / KCAL_PER_G.carbs;
  if (carbsG < 0) {
    return { status: 'invalid', reason: 'negative_carbs' };
  }
  return {
    status: 'ok',
    proteinG,
    fatG,
    carbsG,
    fiberG: fiberGoal(input.targetKcal),
    proteinGPerKg,
    referenceWeightKg,
  };
}

export type MacroPercentages = { proteinPct: number; fatPct: number; carbsPct: number };

/** Percentage mode: each macro as a % of the target kcal; they must add up to 100. */
export function percentMacros(targetKcal: number, split: MacroPercentages): MacroResult {
  const { proteinPct, fatPct, carbsPct } = split;
  if (proteinPct < 0 || fatPct < 0 || carbsPct < 0) {
    return { status: 'invalid', reason: 'negative_value' };
  }
  if (Math.abs(proteinPct + fatPct + carbsPct - 100) > 1e-9) {
    return { status: 'invalid', reason: 'percentages_not_100' };
  }
  return {
    status: 'ok',
    proteinG: (targetKcal * proteinPct) / 100 / KCAL_PER_G.protein,
    fatG: (targetKcal * fatPct) / 100 / KCAL_PER_G.fat,
    carbsG: (targetKcal * carbsPct) / 100 / KCAL_PER_G.carbs,
    fiberG: fiberGoal(targetKcal),
  };
}

export type MacroGrams = { proteinG: number; fatG: number; carbsG: number };

/** Manual mode: grams as typed; shows how far their energy is from the target. */
export function manualMacros(
  targetKcal: number,
  grams: MacroGrams,
): MacroResult<{ macrosKcal: number; differenceKcal: number }> {
  const { proteinG, fatG, carbsG } = grams;
  if (proteinG < 0 || fatG < 0 || carbsG < 0) {
    return { status: 'invalid', reason: 'negative_value' };
  }
  const macrosKcal =
    KCAL_PER_G.protein * proteinG + KCAL_PER_G.fat * fatG + KCAL_PER_G.carbs * carbsG;
  return {
    status: 'ok',
    proteinG,
    fatG,
    carbsG,
    fiberG: fiberGoal(targetKcal),
    macrosKcal,
    differenceKcal: macrosKcal - targetKcal,
  };
}
