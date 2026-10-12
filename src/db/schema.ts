import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// Schema of user.db (docs/02-datos-alimentos.md §8). Every table has a UUID id and
// created_at, updated_at and deleted_at in UTC ISO 8601, because it will sync later;
// deletes are soft. The day a record belongs to is a separate local date ("2026-10-11").

const SEX = ['male', 'female'] as const;
const ACTIVITY = ['sedentary', 'light', 'moderate', 'high', 'very_high'] as const;
const GOAL_TYPE = ['deficit', 'maintenance', 'surplus', 'recomposition'] as const;
const MACRO_MODE = ['auto', 'percent', 'manual'] as const;
const FORMULA = ['mifflin_st_jeor', 'katch_mcardle'] as const;

const syncColumns = {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
};

export const profile = sqliteTable('profile', {
  ...syncColumns,
  sex: text('sex', { enum: SEX }).notNull(),
  birthDate: text('birth_date').notNull(),
  heightCm: real('height_cm').notNull(),
  bodyFatPct: real('body_fat_pct'),
  activityLevel: text('activity_level', { enum: ACTIVITY }).notNull(),
});

export const weightLog = sqliteTable(
  'weight_log',
  {
    ...syncColumns,
    date: text('date').notNull(),
    weightKg: real('weight_kg').notNull(),
  },
  (table) => [index('weight_log_date').on(table.date)],
);

/** Goal history: a new row for every change, never an update of the previous one. */
export const goals = sqliteTable(
  'goals',
  {
    ...syncColumns,
    startDate: text('start_date').notNull(),
    goalType: text('goal_type', { enum: GOAL_TYPE }).notNull(),
    ratePct: real('rate_pct'),
    targetKcal: real('target_kcal').notNull(),
    macroMode: text('macro_mode', { enum: MACRO_MODE }).notNull(),
    proteinG: real('protein_g').notNull(),
    fatG: real('fat_g').notNull(),
    carbsG: real('carbs_g').notNull(),
    fiberG: real('fiber_g').notNull(),
    // Settings of the macro mode: g/kg in auto, percentages in percent.
    proteinGPerKg: real('protein_g_per_kg'),
    proteinPct: real('protein_pct'),
    fatPct: real('fat_pct'),
    carbsPct: real('carbs_pct'),
    // Copy of the data the goal was calculated with, to explain it and compare later.
    inputSex: text('input_sex', { enum: SEX }).notNull(),
    inputAge: integer('input_age').notNull(),
    inputWeightKg: real('input_weight_kg').notNull(),
    inputHeightCm: real('input_height_cm').notNull(),
    inputBodyFatPct: real('input_body_fat_pct'),
    inputActivityLevel: text('input_activity_level', { enum: ACTIVITY }).notNull(),
    formula: text('formula', { enum: FORMULA }).notNull(),
    bmr: real('bmr').notNull(),
    tdee: real('tdee').notNull(),
    requestedAdjustment: real('requested_adjustment').notNull(),
    /** JSON arrays of the engine's adjustment and note codes. */
    adjustments: text('adjustments').notNull(),
    notes: text('notes').notNull(),
    actualRateKgPerWeek: real('actual_rate_kg_per_week').notNull(),
  },
  (table) => [index('goals_created_at').on(table.createdAt)],
);

/** One row per setting; value is JSON. */
export const settings = sqliteTable(
  'settings',
  {
    ...syncColumns,
    key: text('key').notNull(),
    value: text('value').notNull(),
  },
  (table) => [uniqueIndex('settings_key').on(table.key)],
);
