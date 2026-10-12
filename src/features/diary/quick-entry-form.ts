import { z } from 'zod';

import { parseDecimal } from '@/features/profile/profile-form';

export type QuickEntryForm = {
  name: string;
  energyKcal: string;
  proteinG: string;
  fatG: string;
  carbsTotalG: string;
};

export type QuickEntryValues = {
  /** null: the screen names it «Ingreso rápido». */
  name: string | null;
  energyKcal: number;
  proteinG: number | null;
  fatG: number | null;
  carbsTotalG: number | null;
};

const MACROS = ['proteinG', 'fatG', 'carbsTotalG'] as const;

/** An empty field is «sin dato» (null), never zero. */
const optional = (text: string) => (text.trim() === '' ? null : parseDecimal(text));

/** Error messages are translation keys (es-PE.json, quickEntry). */
export const quickEntrySchema = z
  .object({
    name: z.string(),
    energyKcal: z.string(),
    proteinG: z.string(),
    fatG: z.string(),
    carbsTotalG: z.string(),
  })
  .superRefine((form, context) => {
    const kcal = parseDecimal(form.energyKcal);
    if (kcal === null || kcal <= 0) {
      context.addIssue({ code: 'custom', path: ['energyKcal'], message: 'quickEntry.kcalError' });
    }
    for (const key of MACROS) {
      if (form[key].trim() !== '' && parseDecimal(form[key]) === null) {
        context.addIssue({ code: 'custom', path: [key], message: 'quickEntry.numberError' });
      }
    }
  })
  .transform((form): QuickEntryValues => ({
    name: form.name.trim() === '' ? null : form.name.trim(),
    energyKcal: parseDecimal(form.energyKcal) as number,
    proteinG: optional(form.proteinG),
    fatG: optional(form.fatG),
    carbsTotalG: optional(form.carbsTotalG),
  }));
