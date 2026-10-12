import {
  autoMacros,
  computeGoal,
  manualMacros,
  percentMacros,
  type GoalInput,
  type GoalResult,
  type LocalDate,
  type MacroError,
  type MacroGrams,
  type MacroPercentages,
  type Macros,
  type ProfileInput,
} from '@/calc';
import type { Goal, GoalData } from '@/db/user-repository';

export type MacroConfig =
  | { mode: 'auto'; proteinGPerKg: number | null }
  | ({ mode: 'percent' } & MacroPercentages)
  | ({ mode: 'manual' } & MacroGrams);

type OkResult = Extract<GoalResult, { status: 'ok' }>;
type BlockedResult = Extract<GoalResult, { status: 'blocked' }>;

export type BuiltGoal =
  | { status: 'ok'; result: OkResult; macros: Macros; data: GoalData }
  | { status: 'blocked'; result: BlockedResult }
  | { status: 'invalid_macros'; result: OkResult; reason: MacroError };

/** Runs the engine and turns its result into a goals row with a copy of the inputs. */
export function buildGoal(
  profile: ProfileInput,
  goal: GoalInput,
  config: MacroConfig,
  on: LocalDate,
  /** An observed expenditure (phase 7) instead of the activity factor. */
  options: { tdee?: number } = {},
): BuiltGoal {
  const result = computeGoal(profile, goal, on, options);
  if (result.status === 'blocked') {
    return { status: 'blocked', result };
  }

  const target = result.targetKcal;
  const macros =
    config.mode === 'auto'
      ? autoMacros({
          targetKcal: target,
          goalType: goal.type,
          weightKg: profile.weightKg,
          heightCm: profile.heightCm,
          proteinGPerKg: config.proteinGPerKg ?? undefined,
        })
      : config.mode === 'percent'
        ? percentMacros(target, config)
        : manualMacros(target, config);
  if (macros.status === 'invalid') {
    return { status: 'invalid_macros', result, reason: macros.reason };
  }

  const { energy } = result;
  const data: GoalData = {
    startDate: on,
    goalType: goal.type,
    ratePct: goal.ratePct,
    targetKcal: target,
    macroMode: config.mode,
    proteinG: macros.proteinG,
    fatG: macros.fatG,
    carbsG: macros.carbsG,
    fiberG: macros.fiberG,
    proteinGPerKg: 'proteinGPerKg' in macros ? (macros.proteinGPerKg as number) : null,
    proteinPct: config.mode === 'percent' ? config.proteinPct : null,
    fatPct: config.mode === 'percent' ? config.fatPct : null,
    carbsPct: config.mode === 'percent' ? config.carbsPct : null,
    inputSex: profile.sex,
    inputAge: energy.age,
    inputWeightKg: profile.weightKg,
    inputHeightCm: profile.heightCm,
    inputBodyFatPct: profile.bodyFatPct,
    inputActivityLevel: profile.activityLevel,
    formula: energy.formula,
    bmr: energy.bmr,
    tdee: energy.tdee,
    tdeeSource: energy.tdeeSource,
    requestedAdjustment: result.requestedAdjustment,
    adjustments: JSON.stringify(result.adjustments),
    notes: JSON.stringify(result.notes),
    actualRateKgPerWeek: result.actualRateKgPerWeek,
  };
  return { status: 'ok', result, macros, data };
}

/** The goal and macro settings of a stored row, to start an edit from them. */
export function configFromGoal(goal: Goal): { goal: GoalInput; macros: MacroConfig } {
  const macros: MacroConfig =
    goal.macroMode === 'percent'
      ? {
          mode: 'percent',
          proteinPct: goal.proteinPct ?? 0,
          fatPct: goal.fatPct ?? 0,
          carbsPct: goal.carbsPct ?? 0,
        }
      : goal.macroMode === 'manual'
        ? { mode: 'manual', proteinG: goal.proteinG, fatG: goal.fatG, carbsG: goal.carbsG }
        : { mode: 'auto', proteinGPerKg: goal.proteinGPerKg };
  return { goal: { type: goal.goalType, ratePct: goal.ratePct }, macros };
}

/**
 * The expenditure an edited goal keeps: an accepted adaptive TDEE (phase 7) stays when the
 * macros, the goal or the personal data change; only a new adaptive proposal replaces it.
 */
export function keptTdee(goal: Pick<Goal, 'tdee' | 'tdeeSource'>): { tdee?: number } {
  return goal.tdeeSource === 'adaptive' ? { tdee: goal.tdee } : {};
}
