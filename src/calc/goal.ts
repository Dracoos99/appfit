import {
  ACTIVITY_FACTORS,
  AGE_NOTE_ABOVE,
  CALORIE_FLOOR,
  GOAL_RATES,
  KCAL_PER_KG,
  MAX_DEFICIT_SHARE,
  MAX_SURPLUS_SHARE,
  MIN_AGE,
  RECOMPOSITION_FACTOR,
  UNDERWEIGHT_BMI,
} from './constants';
import { ageOn } from './profile';
import type {
  Adjustment,
  EnergyBreakdown,
  GoalInput,
  GoalResult,
  LocalDate,
  Note,
  ProfileInput,
} from './types';

/** BMR (Mifflin-St Jeor, or Katch-McArdle with a body fat %) and TDEE (docs/03 §3 and §4). */
export function computeEnergy(profile: ProfileInput, on: LocalDate): EnergyBreakdown {
  const age = ageOn(profile.birthDate, on);
  const heightM = profile.heightCm / 100;
  const bmi = profile.weightKg / (heightM * heightM);

  let bmr: number;
  let leanMassKg: number | null = null;
  if (profile.bodyFatPct !== null) {
    leanMassKg = profile.weightKg * (1 - profile.bodyFatPct / 100);
    bmr = 370 + 21.6 * leanMassKg;
  } else {
    const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * age;
    bmr = profile.sex === 'male' ? base + 5 : base - 161;
  }

  const activityFactor = ACTIVITY_FACTORS[profile.activityLevel];
  return {
    age,
    formula: leanMassKg === null ? 'mifflin_st_jeor' : 'katch_mcardle',
    leanMassKg,
    bmi,
    bmr,
    activityFactor,
    tdee: bmr * activityFactor,
    tdeeSource: 'formula',
  };
}

function checkRate(goal: GoalInput): void {
  const rates = GOAL_RATES[goal.type];
  if (rates.length > 0 && (goal.ratePct === null || !rates.includes(goal.ratePct))) {
    throw new Error(`Rate ${goal.ratePct} is not offered for ${goal.type}`);
  }
}

/**
 * Daily calorie target with the safety limits of docs/03 §6, applied in order.
 * A blocked goal is a result with its reason, not an exception. No intermediate rounding.
 * `options.tdee` is an observed expenditure (docs/03 §10) used instead of the activity
 * factor; every safety limit still applies over it.
 */
export function computeGoal(
  profile: ProfileInput,
  goal: GoalInput,
  on: LocalDate,
  options: { tdee?: number } = {},
): GoalResult {
  checkRate(goal);
  const formula = computeEnergy(profile, on);
  const energy =
    options.tdee === undefined
      ? formula
      : { ...formula, tdee: options.tdee, tdeeSource: 'adaptive' as const };
  const { tdee, bmr } = energy;

  // Rule 1: under 18 only allows maintenance (the form already rejects these profiles).
  if (energy.age < MIN_AGE && goal.type !== 'maintenance') {
    return { status: 'blocked', reason: 'under_18', energy, allowedGoals: ['maintenance'] };
  }
  // Rule 2: a BMI under 18.5 blocks losing weight.
  if (energy.bmi < UNDERWEIGHT_BMI && (goal.type === 'deficit' || goal.type === 'recomposition')) {
    return {
      status: 'blocked',
      reason: 'underweight',
      energy,
      allowedGoals: ['maintenance', 'surplus'],
    };
  }

  const adjustments: Adjustment[] = [];
  const dailyChange =
    goal.ratePct === null ? 0 : ((profile.weightKg * goal.ratePct) / 100) * (KCAL_PER_KG / 7);
  let requestedAdjustment = 0;
  let target: number;

  switch (goal.type) {
    case 'maintenance':
      target = tdee;
      break;
    case 'recomposition':
      requestedAdjustment = tdee * (1 - RECOMPOSITION_FACTOR);
      target = tdee * RECOMPOSITION_FACTOR;
      break;
    case 'deficit': {
      requestedAdjustment = dailyChange;
      const cap = tdee * MAX_DEFICIT_SHARE; // rule 3
      let adjustment = dailyChange;
      if (adjustment > cap) {
        adjustment = cap;
        adjustments.push('deficit_cap');
      }
      target = tdee - adjustment;
      break;
    }
    case 'surplus': {
      requestedAdjustment = dailyChange;
      const cap = tdee * MAX_SURPLUS_SHARE; // rule 5
      let adjustment = dailyChange;
      if (adjustment > cap) {
        adjustment = cap;
        adjustments.push('surplus_cap');
      }
      target = tdee + adjustment;
      break;
    }
  }

  // Rule 4: calorie floor for losing weight, never above the TDEE.
  if (goal.type === 'deficit' || goal.type === 'recomposition') {
    const floor = CALORIE_FLOOR[profile.sex];
    if (floor > tdee) {
      target = tdee;
      adjustments.push('floor_above_tdee');
    } else if (target < floor) {
      target = floor;
      adjustments.push('calorie_floor');
    }
  }

  const notes: Note[] = [];
  if (target < bmr) {
    notes.push('below_bmr'); // rule 6, informative only
  }
  if (energy.age > AGE_NOTE_ABOVE) {
    notes.push('age_over_80');
  }

  const actualRateKgPerWeek = ((target - tdee) * 7) / KCAL_PER_KG;
  return {
    status: 'ok',
    energy,
    goal,
    requestedAdjustment,
    targetKcal: target,
    adjustments,
    notes,
    actualRateKgPerWeek,
    actualRatePct: (Math.abs(actualRateKgPerWeek) / profile.weightKg) * 100,
  };
}
