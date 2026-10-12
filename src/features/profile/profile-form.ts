import { z } from 'zod';

import {
  BODY_FAT_RANGE_PCT,
  HEIGHT_RANGE_CM,
  MIN_AGE,
  WEIGHT_RANGE_KG,
  ageOn,
  isValidLocalDate,
  type LocalDate,
  type Sex,
} from '@/calc';

// The Android keyboard shows a comma or a point depending on the phone's language, so
// both are accepted as the decimal separator (docs/01 §5). No thousands separators.
const DECIMAL = /^\d+(?:[.,]\d+)?$/;

export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  return DECIMAL.test(trimmed) ? Number(trimmed.replace(',', '.')) : null;
}

export function toBirthDate(day: string, month: string, year: string): LocalDate | null {
  if (
    !/^\d{1,2}$/.test(day.trim()) ||
    !/^\d{1,2}$/.test(month.trim()) ||
    !/^\d{4}$/.test(year.trim())
  ) {
    return null;
  }
  const date = `${year.trim()}-${month.trim().padStart(2, '0')}-${day.trim().padStart(2, '0')}`;
  return isValidLocalDate(date) ? date : null;
}

/** What the person types: strings, so "62,5" can be read. */
export type PersonalDataForm = {
  sex: Sex;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  heightCm: string;
  weightKg: string;
  bodyFatPct: string;
};

export type PersonalData = {
  sex: Sex;
  birthDate: LocalDate;
  heightCm: number;
  weightKg: number;
  bodyFatPct: number | null;
};

const inRange = (range: { min: number; max: number }) => (value: number | null) =>
  value !== null && value >= range.min && value <= range.max;

/** Error messages are translation keys (es-PE.json, profileForm.errors). */
export function makePersonalDataSchema(today: LocalDate) {
  return z
    .object({
      sex: z.enum(['female', 'male']),
      birthDay: z.string(),
      birthMonth: z.string(),
      birthYear: z.string(),
      heightCm: z.string(),
      weightKg: z.string(),
      bodyFatPct: z.string(),
    })
    .superRefine((form, context) => {
      const birthDate = toBirthDate(form.birthDay, form.birthMonth, form.birthYear);
      if (birthDate === null) {
        context.addIssue({
          code: 'custom',
          path: ['birthDay'],
          message: 'profileForm.errors.birthDate',
        });
      } else if (ageOn(birthDate, today) < MIN_AGE) {
        // The app is for adults only (docs/01, A9).
        context.addIssue({
          code: 'custom',
          path: ['birthDay'],
          message: 'profileForm.errors.under18',
        });
      }
      if (!inRange(HEIGHT_RANGE_CM)(parseDecimal(form.heightCm))) {
        context.addIssue({
          code: 'custom',
          path: ['heightCm'],
          message: 'profileForm.errors.height',
        });
      }
      if (!inRange(WEIGHT_RANGE_KG)(parseDecimal(form.weightKg))) {
        context.addIssue({
          code: 'custom',
          path: ['weightKg'],
          message: 'profileForm.errors.weight',
        });
      }
      if (
        form.bodyFatPct.trim() !== '' &&
        !inRange(BODY_FAT_RANGE_PCT)(parseDecimal(form.bodyFatPct))
      ) {
        context.addIssue({
          code: 'custom',
          path: ['bodyFatPct'],
          message: 'profileForm.errors.bodyFat',
        });
      }
    })
    .transform((form): PersonalData => ({
      sex: form.sex,
      birthDate: toBirthDate(form.birthDay, form.birthMonth, form.birthYear) as LocalDate,
      heightCm: parseDecimal(form.heightCm) as number,
      weightKg: parseDecimal(form.weightKg) as number,
      bodyFatPct: form.bodyFatPct.trim() === '' ? null : parseDecimal(form.bodyFatPct),
    }));
}
