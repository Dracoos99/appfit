import { z } from 'zod';

import { isValidLocalDate, WEIGHT_RANGE_KG, type LocalDate } from '@/calc';
import { parseDecimal } from '@/features/profile/profile-form';

export type WeightForm = { date: LocalDate; weightKg: string };

/** A weighing: the day (today or before) and kg within the engine's range. */
export function weightFormSchema(today: LocalDate) {
  return z
    .object({ date: z.string(), weightKg: z.string() })
    .superRefine((form, context) => {
      const weight = parseDecimal(form.weightKg);
      if (weight === null || weight < WEIGHT_RANGE_KG.min || weight > WEIGHT_RANGE_KG.max) {
        context.addIssue({
          code: 'custom',
          path: ['weightKg'],
          message: 'profileForm.errors.weight',
        });
      }
      if (!isValidLocalDate(form.date) || form.date > today) {
        context.addIssue({ code: 'custom', path: ['date'], message: 'weight.futureError' });
      }
    })
    .transform((form) => ({ date: form.date, weightKg: parseDecimal(form.weightKg) as number }));
}
