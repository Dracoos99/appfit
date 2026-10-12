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
    /** 'adaptive' when the TDEE was observed from intake and trend (phase 7, docs/03 §10). */
    tdeeSource: text('tdee_source', { enum: ['formula', 'adaptive'] })
      .notNull()
      .default('formula'),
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

// --- Diary (phase 3) ---

const MEAL = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
/** 'recipe' (phase 6) is an own recipe; 'quick' a quick entry without a food. */
const ORIGIN = ['catalog', 'off', 'custom', 'quick', 'recipe'] as const;
/** '100g' and '100ml' copy the food's basis; 'entry' means the values are for the whole entry. */
const ENTRY_BASIS = ['100g', '100ml', 'entry'] as const;
const FOOD_BASIS = ['100g', '100ml'] as const;

/** The nutritional columns of foods in catalog.db, per the basis of each row. */
const nutritionColumns = () => ({
  energyKcal: real('energy_kcal'),
  proteinG: real('protein_g'),
  fatG: real('fat_g'),
  carbsTotalG: real('carbs_total_g'),
  carbsAvailG: real('carbs_avail_g'),
  fiberG: real('fiber_g'),
  sugarsG: real('sugars_g'),
  satFatG: real('sat_fat_g'),
  sodiumMg: real('sodium_mg'),
});

/**
 * One logged food. It keeps a copy of the values used, so the history does not change when
 * the catalog is corrected. A food is referenced by origin + stable key, never by a catalog id.
 */
export const diaryEntries = sqliteTable(
  'diary_entries',
  {
    ...syncColumns,
    date: text('date').notNull(),
    meal: text('meal', { enum: MEAL }).notNull(),
    origin: text('origin', { enum: ORIGIN }).notNull(),
    /** 'tpca:SS155' in the catalog, the barcode in Open Food Facts, the UUID of an own food. */
    foodKey: text('food_key'),
    name: text('name').notNull(),
    brand: text('brand'),
    groupCode: text('group_code'),
    quality: text('quality'),
    basis: text('basis', { enum: ENTRY_BASIS }).notNull(),
    /** Grams for '100g', milliliters for '100ml', null for 'entry'. */
    amount: real('amount'),
    ...nutritionColumns(),
  },
  (table) => [index('diary_entries_date').on(table.date)],
);

/** Foods and products the person adds; empty fields are NULL ("sin dato"). */
export const customFoods = sqliteTable(
  'custom_foods',
  {
    ...syncColumns,
    name: text('name').notNull(),
    brand: text('brand'),
    /** The digits as typed or read; looked up with barcodeCandidates (phase 4). */
    barcode: text('barcode'),
    basis: text('basis', { enum: FOOD_BASIS }).notNull(),
    ...nutritionColumns(),
    /** The label's serving, in grams or milliliters per the basis (phase 4). */
    servingAmount: real('serving_amount'),
    /**
     * A package without a nutrition label takes its values from a catalog food; its own
     * nutritional columns stay NULL (phase 4).
     */
    linkedOrigin: text('linked_origin', { enum: ['catalog'] }),
    linkedFoodKey: text('linked_food_key'),
  },
  (table) => [index('custom_foods_barcode').on(table.barcode)],
);

export const favorites = sqliteTable(
  'favorites',
  {
    ...syncColumns,
    origin: text('origin', { enum: ORIGIN }).notNull(),
    foodKey: text('food_key').notNull(),
  },
  (table) => [uniqueIndex('favorites_food').on(table.origin, table.foodKey)],
);

/** "Día completo": the person says the day is fully logged (used by adherence, phase 5). */
export const dayStatus = sqliteTable(
  'day_status',
  {
    ...syncColumns,
    date: text('date').notNull(),
    complete: integer('complete', { mode: 'boolean' }).notNull(),
  },
  (table) => [uniqueIndex('day_status_date').on(table.date)],
);

// --- Products (phase 4) ---

/**
 * Answers of the Open Food Facts API by barcode: the private copy its licence allows
 * (docs/02 §4). A 'not_found' is asked again after 7 days; a 'found' is kept.
 */
export const offCache = sqliteTable(
  'off_cache',
  {
    ...syncColumns,
    barcode: text('barcode').notNull(),
    status: text('status', { enum: ['found', 'not_found'] }).notNull(),
    name: text('name'),
    brand: text('brand'),
    /** NULL when not found. */
    basis: text('basis', { enum: FOOD_BASIS }),
    needsPreparation: integer('needs_preparation', { mode: 'boolean' }).notNull().default(false),
    ...nutritionColumns(),
    /** When the API answered, UTC. */
    fetchedAt: text('fetched_at').notNull(),
  },
  (table) => [uniqueIndex('off_cache_barcode').on(table.barcode)],
);

// --- Tracking (phase 5) ---

/** One row per drink, so «Deshacer» is a soft delete of that row. */
export const waterLog = sqliteTable(
  'water_log',
  {
    ...syncColumns,
    date: text('date').notNull(),
    amountMl: real('amount_ml').notNull(),
  },
  (table) => [index('water_log_date').on(table.date)],
);

// --- Recipes and personal servings (phase 6) ---

/**
 * An own recipe. Its values per 100 g are calculated from the ingredients over the final
 * cooked weight, each time it is read; a diary entry keeps its own copy, as always.
 */
export const recipes = sqliteTable('recipes', {
  ...syncColumns,
  name: text('name').notNull(),
  servings: integer('servings').notNull(),
  finalCookedGrams: real('final_cooked_grams').notNull(),
});

/**
 * One ingredient of a recipe, by its stable reference only: no copy of its name or values,
 * so no Open Food Facts data is copied outside the diary and off_cache.
 */
export const recipeItems = sqliteTable(
  'recipe_items',
  {
    ...syncColumns,
    recipeId: text('recipe_id').notNull(),
    origin: text('origin', { enum: ['catalog', 'off', 'custom'] }).notNull(),
    foodKey: text('food_key').notNull(),
    /** Raw grams, or milliliters for a food per 100 ml. */
    amount: real('amount').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [index('recipe_items_recipe').on(table.recipeId)],
);

/** "Mi plato de almuerzo": an amount of a food saved with a name. */
export const savedServings = sqliteTable(
  'saved_servings',
  {
    ...syncColumns,
    origin: text('origin', { enum: ORIGIN }).notNull(),
    foodKey: text('food_key').notNull(),
    label: text('label').notNull(),
    /** Grams, or milliliters for a food per 100 ml. */
    amount: real('amount').notNull(),
  },
  (table) => [index('saved_servings_food').on(table.origin, table.foodKey)],
);
