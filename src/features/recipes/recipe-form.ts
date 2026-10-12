import { z } from 'zod';

import { parseDecimal } from '@/features/profile/profile-form';

/** What the recipe screen edits: texts as typed, ingredients by reference. */
export type RecipeForm = {
  name: string;
  servings: string;
  finalCookedGrams: string;
  ingredients: { origin: 'catalog' | 'off' | 'custom'; foodKey: string; amount: string }[];
};

const MAX_SERVINGS = 100;
// A pot of 50 kg is already a party; more is a typing error.
const MAX_COOKED_GRAMS = 50_000;

const positive = (text: string) => {
  const value = parseDecimal(text);
  return value !== null && value > 0 ? value : null;
};

/** Error messages are translation keys (es-PE.json, recipe). */
export const recipeFormSchema = z
  .object({
    name: z.string(),
    servings: z.string(),
    finalCookedGrams: z.string(),
    ingredients: z.array(
      z.object({
        origin: z.enum(['catalog', 'off', 'custom']),
        foodKey: z.string(),
        amount: z.string(),
      }),
    ),
  })
  .superRefine((form, context) => {
    const issue = (path: (string | number)[], message: string) =>
      context.addIssue({ code: 'custom', path, message: `recipe.${message}` });
    if (form.name.trim() === '') issue(['name'], 'nameError');
    const servings = Number(form.servings.trim());
    if (!/^\d+$/.test(form.servings.trim()) || servings < 1 || servings > MAX_SERVINGS) {
      issue(['servings'], 'servingsError');
    }
    const cooked = positive(form.finalCookedGrams);
    if (cooked === null || cooked > MAX_COOKED_GRAMS) issue(['finalCookedGrams'], 'weightError');
    if (form.ingredients.length === 0) issue(['ingredients'], 'noIngredients');
    form.ingredients.forEach((item, index) => {
      if (positive(item.amount) === null) issue(['ingredients', index], 'amountError');
    });
  })
  .transform((form) => ({
    name: form.name.trim(),
    servings: Number(form.servings.trim()),
    finalCookedGrams: positive(form.finalCookedGrams) as number,
    items: form.ingredients.map((item) => ({
      origin: item.origin,
      foodKey: item.foodKey,
      amount: positive(item.amount) as number,
    })),
  }));
