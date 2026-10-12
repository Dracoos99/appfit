import { z } from 'zod';

import { parseDecimal } from '@/features/profile/profile-form';
import { cleanBarcode, isValidGtin } from '@/features/scanner/barcode';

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

/** A catalog food that gives its values to a product whose package has no label. */
export type LinkedFood = {
  origin: 'catalog';
  foodKey: string;
  name: string;
  basis: '100g' | '100ml';
};

export type CustomFoodForm = {
  name: string;
  brand: string;
  barcode: string;
  /** What the label's values refer to; per serving they are converted to per 100. */
  per: '100g' | '100ml' | 'serving';
  /** Unit of the serving when the values are per serving: grams (solid) or ml (beverage). */
  servingUnit: 'g' | 'ml';
  servingAmount: string;
  /** "El envase no trae la tabla nutricional": the values come from `linked`. */
  noLabel: boolean;
  linked: LinkedFood | null;
} & Record<Nutrient, string>;

/** What custom_foods keeps (docs/02 §8). */
export type CustomFoodValues = {
  name: string;
  brand: string | null;
  barcode: string | null;
  basis: '100g' | '100ml';
  servingAmount: number | null;
  linkedOrigin: 'catalog' | null;
  linkedFoodKey: string | null;
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbsTotalG: number | null;
  carbsAvailG: number | null;
  fiberG: number | null;
  sugarsG: number | null;
  satFatG: number | null;
  sodiumMg: number | null;
};

// Grams of a nutrient cannot exceed the 100 g of food they are part of.
const GRAMS = ['proteinG', 'fatG', 'carbsTotalG', 'fiberG', 'sugarsG', 'satFatG'] as const;

/** A label value per serving, as a value per 100 g or 100 ml. No rounding: that is for display. */
export function perServingTo100(value: number, servingAmount: number): number {
  return (value * 100) / servingAmount;
}

/** An empty field is «sin dato» (null), never zero. */
const optional = (text: string) => (text.trim() === '' ? null : parseDecimal(text));

const basisOf = (form: CustomFoodForm): '100g' | '100ml' => {
  if (form.noLabel && form.linked) return form.linked.basis;
  if (form.per === 'serving') return form.servingUnit === 'ml' ? '100ml' : '100g';
  return form.per;
};

/** The serving size, or null when empty or not a positive number. */
const servingOf = (form: CustomFoodForm) => {
  const value = optional(form.servingAmount);
  return value !== null && value > 0 ? value : null;
};

/** A value as stored: per 100, converted from the serving when needed. */
const per100 = (form: CustomFoodForm, key: Nutrient): number | null => {
  const value = optional(form[key]);
  if (value === null || form.per !== 'serving') return value;
  const serving = servingOf(form);
  return serving === null ? null : perServingTo100(value, serving);
};

/**
 * Error messages are translation keys (es-PE.json, customFood). `isBarcodeTaken` says
 * whether another own product already has the (cleaned) code.
 */
export function customFoodSchema(isBarcodeTaken: (code: string) => boolean = () => false) {
  return z
    .object({
      name: z.string(),
      brand: z.string(),
      barcode: z.string(),
      per: z.enum(['100g', '100ml', 'serving']),
      servingUnit: z.enum(['g', 'ml']),
      servingAmount: z.string(),
      noLabel: z.boolean(),
      linked: z
        .object({
          origin: z.literal('catalog'),
          foodKey: z.string(),
          name: z.string(),
          basis: z.enum(['100g', '100ml']),
        })
        .nullable(),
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
      const issue = (path: string, message: string) =>
        context.addIssue({ code: 'custom', path: [path], message: `customFood.${message}` });

      if (form.name.trim() === '') issue('name', 'nameError');

      const code = cleanBarcode(form.barcode);
      if (code !== '') {
        if (!isValidGtin(code)) issue('barcode', 'barcodeError');
        else if (isBarcodeTaken(code)) issue('barcode', 'barcodeTakenError');
      }

      const servingTyped = form.servingAmount.trim() !== '';
      if ((form.per === 'serving' || servingTyped) && servingOf(form) === null) {
        issue('servingAmount', 'servingError');
      }

      if (form.noLabel) {
        if (form.linked === null) issue('linked', 'linkError');
        return;
      }
      const basis = basisOf(form);
      for (const key of CUSTOM_FOOD_NUTRIENTS) {
        if (form[key].trim() === '') continue;
        if (parseDecimal(form[key]) === null) {
          issue(key, 'numberError');
          continue;
        }
        const value = per100(form, key);
        if (
          basis === '100g' &&
          (GRAMS as readonly string[]).includes(key) &&
          value !== null &&
          value > 100
        ) {
          issue(key, 'over100Error');
        }
      }
    })
    .transform((form): CustomFoodValues => {
      const value = (key: Nutrient) => (form.noLabel ? null : per100(form, key));
      const code = cleanBarcode(form.barcode);
      return {
        name: form.name.trim(),
        brand: form.brand.trim() === '' ? null : form.brand.trim(),
        barcode: code === '' ? null : code,
        basis: basisOf(form),
        servingAmount: servingOf(form),
        linkedOrigin: form.noLabel && form.linked ? form.linked.origin : null,
        linkedFoodKey: form.noLabel && form.linked ? form.linked.foodKey : null,
        energyKcal: value('energyKcal'),
        proteinG: value('proteinG'),
        fatG: value('fatG'),
        carbsTotalG: value('carbsTotalG'),
        // Peruvian labels give total carbohydrates; the available ones stay «sin dato».
        carbsAvailG: null,
        fiberG: value('fiberG'),
        sugarsG: value('sugarsG'),
        satFatG: value('satFatG'),
        sodiumMg: value('sodiumMg'),
      };
    });
}
