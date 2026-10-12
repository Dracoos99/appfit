import { z } from 'zod';

import type { CustomFoodData } from '@/db/diary-repository';
import { parseDecimal } from '@/features/profile/profile-form';

/** The nutrients an own food asks for, as on a Peruvian label. */
export const CUSTOM_FOOD_NUTRIENTS = [
  'energyKcal',
  'proteinG',
  'fatG',
  'carbsTotalG',
  'fiberG',
  'sugarsG',
  'satFatG',
  'sodiumMg',
] as const;

type Nutrient = (typeof CUSTOM_FOOD_NUTRIENTS)[number];

export type CustomFoodForm = { name: string; brand: string; basis: '100g' | '100ml' } & Record<
  Nutrient,
  string
>;

// Grams of a nutrient cannot exceed the 100 g of food they are part of.
const GRAMS = ['proteinG', 'fatG', 'carbsTotalG', 'fiberG', 'sugarsG', 'satFatG'] as const;

/** An empty field is «sin dato» (null), never zero. */
const optional = (text: string) => (text.trim() === '' ? null : parseDecimal(text));

/** Error messages are translation keys (es-PE.json, customFood). */
export const customFoodSchema = z
  .object({
    name: z.string(),
    brand: z.string(),
    basis: z.enum(['100g', '100ml']),
    energyKcal: z.string(),
    proteinG: z.string(),
    fatG: z.string(),
    carbsTotalG: z.string(),
    fiberG: z.string(),
    sugarsG: z.string(),
    satFatG: z.string(),
    sodiumMg: z.string(),
  })
  .superRefine((form, context) => {
    if (form.name.trim() === '') {
      context.addIssue({ code: 'custom', path: ['name'], message: 'customFood.nameError' });
    }
    for (const key of CUSTOM_FOOD_NUTRIENTS) {
      if (form[key].trim() === '') continue;
      const value = parseDecimal(form[key]);
      if (value === null) {
        context.addIssue({ code: 'custom', path: [key], message: 'customFood.numberError' });
      } else if (
        form.basis === '100g' &&
        (GRAMS as readonly string[]).includes(key) &&
        value > 100
      ) {
        context.addIssue({ code: 'custom', path: [key], message: 'customFood.over100Error' });
      }
    }
  })
  .transform((form): CustomFoodData => ({
    name: form.name.trim(),
    brand: form.brand.trim() === '' ? null : form.brand.trim(),
    barcode: null,
    basis: form.basis,
    energyKcal: optional(form.energyKcal),
    proteinG: optional(form.proteinG),
    fatG: optional(form.fatG),
    carbsTotalG: optional(form.carbsTotalG),
    // Peruvian labels give total carbohydrates; the available ones stay «sin dato».
    carbsAvailG: null,
    fiberG: optional(form.fiberG),
    sugarsG: optional(form.sugarsG),
    satFatG: optional(form.satFatG),
    sodiumMg: optional(form.sodiumMg),
  }));
