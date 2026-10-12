import { and, asc, eq, isNull } from 'drizzle-orm';

import type { FoodRef } from './diary-repository';
import { recipeItems, recipes, savedServings } from './schema';
import { utcTimestamp } from './time';
import { newRecord, type RecordEnv, type UserDb } from './user-repository';

// Own recipes and personal servings (phase 6). Deletes are soft, so «Deshacer» works and
// the rows can sync later.

export type Recipe = typeof recipes.$inferSelect;
export type RecipeItem = typeof recipeItems.$inferSelect;
export type RecipeWithItems = Recipe & { items: RecipeItem[] };
export type IngredientRef = { origin: RecipeItem['origin']; foodKey: string };
export type RecipeData = {
  /** Present when editing an existing recipe. */
  id?: string;
  name: string;
  servings: number;
  finalCookedGrams: number;
  items: (IngredientRef & { amount: number })[];
};
export type SavedServing = typeof savedServings.$inferSelect;

/** Creates or edits a recipe; editing replaces its ingredients. Returns its id. */
export function saveRecipe(db: UserDb, env: RecordEnv, data: RecipeData): string {
  const record = newRecord(env);
  const id = data.id ?? record.id;
  const now = record.updatedAt;
  db.transaction((tx) => {
    if (data.id === undefined) {
      tx.insert(recipes)
        .values({
          ...record,
          name: data.name,
          servings: data.servings,
          finalCookedGrams: data.finalCookedGrams,
        })
        .run();
    } else {
      tx.update(recipes)
        .set({
          name: data.name,
          servings: data.servings,
          finalCookedGrams: data.finalCookedGrams,
          updatedAt: now,
        })
        .where(eq(recipes.id, id))
        .run();
      tx.update(recipeItems)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(eq(recipeItems.recipeId, id), isNull(recipeItems.deletedAt)))
        .run();
    }
    data.items.forEach((item, position) => {
      tx.insert(recipeItems)
        .values({ ...newRecord(env), recipeId: id, ...item, position })
        .run();
    });
  });
  return id;
}

export function getRecipe(db: UserDb, id: string): RecipeWithItems | undefined {
  const recipe = db
    .select()
    .from(recipes)
    .where(and(eq(recipes.id, id), isNull(recipes.deletedAt)))
    .get();
  if (recipe === undefined) return undefined;
  const items = db
    .select()
    .from(recipeItems)
    .where(and(eq(recipeItems.recipeId, id), isNull(recipeItems.deletedAt)))
    .orderBy(asc(recipeItems.position))
    .all();
  return { ...recipe, items };
}

/** The recipes, by name; reusable with useLiveQuery. */
export function recipesQuery(db: UserDb) {
  return db.select().from(recipes).where(isNull(recipes.deletedAt)).orderBy(asc(recipes.name));
}

export function listRecipes(db: UserDb): Recipe[] {
  return recipesQuery(db).all();
}

export function removeRecipe(db: UserDb, env: RecordEnv, id: string): void {
  const now = utcTimestamp(env.now());
  db.update(recipes).set({ deletedAt: now, updatedAt: now }).where(eq(recipes.id, id)).run();
}

export function restoreRecipe(db: UserDb, env: RecordEnv, id: string): void {
  db.update(recipes)
    .set({ deletedAt: null, updatedAt: utcTimestamp(env.now()) })
    .where(eq(recipes.id, id))
    .run();
}

// --- Personal servings ---

export function addSavedServing(
  db: UserDb,
  env: RecordEnv,
  ref: FoodRef,
  label: string,
  amount: number,
): string {
  const record = newRecord(env);
  db.insert(savedServings)
    .values({ ...record, ...ref, label, amount })
    .run();
  return record.id;
}

/** The servings saved for a food, oldest first; reusable with useLiveQuery. */
export function savedServingsQuery(db: UserDb, ref: FoodRef) {
  return db
    .select()
    .from(savedServings)
    .where(
      and(
        eq(savedServings.origin, ref.origin),
        eq(savedServings.foodKey, ref.foodKey),
        isNull(savedServings.deletedAt),
      ),
    )
    .orderBy(asc(savedServings.createdAt));
}

export function savedServingsFor(db: UserDb, ref: FoodRef): SavedServing[] {
  return savedServingsQuery(db, ref).all();
}

export function removeSavedServing(db: UserDb, env: RecordEnv, id: string): void {
  const now = utcTimestamp(env.now());
  db.update(savedServings)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(savedServings.id, id))
    .run();
}

export function restoreSavedServing(db: UserDb, env: RecordEnv, id: string): void {
  db.update(savedServings)
    .set({ deletedAt: null, updatedAt: utcTimestamp(env.now()) })
    .where(eq(savedServings.id, id))
    .run();
}
