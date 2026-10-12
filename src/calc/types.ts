// Inputs and results of the calculation engine (docs/03-motor-calculo.md).
// Pure TypeScript: no React, no SQLite.

/** Sex used by the formulas; the calorie floor also depends on it. */
export type Sex = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high';

export type GoalType = 'deficit' | 'maintenance' | 'surplus' | 'recomposition';

export type Formula = 'mifflin_st_jeor' | 'katch_mcardle';

/** A local calendar date as text, e.g. "2026-10-11" (CLAUDE.md: never derived from UTC). */
export type LocalDate = string;

export type ProfileInput = {
  sex: Sex;
  birthDate: LocalDate;
  heightCm: number;
  weightKg: number;
  /** Optional; when present, Katch-McArdle is used. */
  bodyFatPct: number | null;
  activityLevel: ActivityLevel;
};

export type GoalInput = {
  type: GoalType;
  /** % of current weight per week; ignored for maintenance and recomposition. */
  ratePct: number | null;
};

/** Safety rule that blocks a goal (docs/03 §6, rules 1 and 2). */
export type BlockReason = 'under_18' | 'underweight';

/** Safety rule that changed the requested goal (docs/03 §6, rules 3 to 5). */
export type Adjustment = 'deficit_cap' | 'calorie_floor' | 'floor_above_tdee' | 'surplus_cap';

/** Information shown without blocking. */
export type Note = 'below_bmr' | 'age_over_80';

export type EnergyBreakdown = {
  age: number;
  formula: Formula;
  /** Fat-free mass, only with Katch-McArdle. */
  leanMassKg: number | null;
  bmi: number;
  bmr: number;
  activityFactor: number;
  tdee: number;
  /** 'formula': BMR × activity factor; 'adaptive': observed from intake and trend (phase 7). */
  tdeeSource: 'formula' | 'adaptive';
};

export type GoalResult =
  | {
      status: 'blocked';
      reason: BlockReason;
      energy: EnergyBreakdown;
      /** Goals the person can choose instead. */
      allowedGoals: GoalType[];
    }
  | {
      status: 'ok';
      energy: EnergyBreakdown;
      goal: GoalInput;
      /** Requested daily change in kcal before the safety rules (0 for maintenance). */
      requestedAdjustment: number;
      targetKcal: number;
      adjustments: Adjustment[];
      notes: Note[];
      /** Estimated weekly change after the safety rules: negative loses, positive gains. */
      actualRateKgPerWeek: number;
      actualRatePct: number;
    };
