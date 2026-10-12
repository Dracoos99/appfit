import {
  ACTIVITY_FACTORS,
  CALORIE_FLOOR,
  type Adjustment,
  type Formula,
  type GoalType,
  type Note,
  type ProfileInput,
} from '@/calc';
import type { Goal } from '@/db/user-repository';

import type { BuiltGoal } from './goal-builder';

/** What the screens show of a goal, whether it is a preview or a saved row. */
export type GoalView = {
  goalType: GoalType;
  targetKcal: number;
  bmr: number;
  tdee: number;
  tdeeSource: 'formula' | 'adaptive';
  formula: Formula;
  activityFactor: number;
  requestedAdjustment: number;
  adjustments: Adjustment[];
  notes: Note[];
  /** Negative loses, positive gains. */
  actualRateKgPerWeek: number;
  actualRatePct: number;
  floorKcal: number;
  weightKg: number;
  heightCm: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
};

export function viewFromBuilt(
  built: Extract<BuiltGoal, { status: 'ok' }>,
  profile: ProfileInput,
): GoalView {
  const { result, macros } = built;
  return {
    goalType: result.goal.type,
    targetKcal: result.targetKcal,
    bmr: result.energy.bmr,
    tdee: result.energy.tdee,
    tdeeSource: result.energy.tdeeSource,
    formula: result.energy.formula,
    activityFactor: result.energy.activityFactor,
    requestedAdjustment: result.requestedAdjustment,
    adjustments: result.adjustments,
    notes: result.notes,
    actualRateKgPerWeek: result.actualRateKgPerWeek,
    actualRatePct: result.actualRatePct,
    floorKcal: CALORIE_FLOOR[profile.sex],
    weightKg: profile.weightKg,
    heightCm: profile.heightCm,
    proteinG: macros.proteinG,
    fatG: macros.fatG,
    carbsG: macros.carbsG,
    fiberG: macros.fiberG,
  };
}

export function viewFromGoal(goal: Goal): GoalView {
  return {
    goalType: goal.goalType,
    targetKcal: goal.targetKcal,
    bmr: goal.bmr,
    tdee: goal.tdee,
    tdeeSource: goal.tdeeSource,
    formula: goal.formula,
    activityFactor: ACTIVITY_FACTORS[goal.inputActivityLevel],
    requestedAdjustment: goal.requestedAdjustment,
    adjustments: JSON.parse(goal.adjustments),
    notes: JSON.parse(goal.notes),
    actualRateKgPerWeek: goal.actualRateKgPerWeek,
    actualRatePct: (Math.abs(goal.actualRateKgPerWeek) / goal.inputWeightKg) * 100,
    floorKcal: CALORIE_FLOOR[goal.inputSex],
    weightKg: goal.inputWeightKg,
    heightCm: goal.inputHeightCm,
    proteinG: goal.proteinG,
    fatG: goal.fatG,
    carbsG: goal.carbsG,
    fiberG: goal.fiberG,
  };
}
