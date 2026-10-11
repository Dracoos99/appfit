import { BODY_FAT_RANGE_PCT, HEIGHT_RANGE_CM, MIN_AGE, WEIGHT_RANGE_KG } from './constants';
import type { LocalDate, ProfileInput } from './types';

export type ProfileError =
  | 'invalid_birth_date'
  | 'under_18'
  | 'height_out_of_range'
  | 'weight_out_of_range'
  | 'body_fat_out_of_range';

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseLocalDate(date: LocalDate): { year: number; month: number; day: number } | null {
  const match = LOCAL_DATE.exec(date);
  if (match === null) {
    return null;
  }
  const [year, month, day] = match.slice(1).map(Number);
  // Reject 2026-02-30: a real date round-trips through Date.UTC unchanged.
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function isValidLocalDate(date: LocalDate): boolean {
  return parseLocalDate(date) !== null;
}

/** Completed years on a given local date (docs/03 §2). */
export function ageOn(birthDate: LocalDate, on: LocalDate): number {
  const birth = parseLocalDate(birthDate);
  const day = parseLocalDate(on);
  if (birth === null || day === null) {
    throw new Error(`Invalid local date: ${birth === null ? birthDate : on}`);
  }
  const hadBirthday =
    day.month > birth.month || (day.month === birth.month && day.day >= birth.day);
  return day.year - birth.year - (hadBirthday ? 0 : 1);
}

/** Range checks of docs/03 §2. The form uses them; the engine assumes a valid profile. */
export function validateProfile(profile: ProfileInput, on: LocalDate): ProfileError[] {
  const errors: ProfileError[] = [];
  if (!isValidLocalDate(profile.birthDate)) {
    errors.push('invalid_birth_date');
  } else if (ageOn(profile.birthDate, on) < MIN_AGE) {
    errors.push('under_18');
  }
  if (profile.heightCm < HEIGHT_RANGE_CM.min || profile.heightCm > HEIGHT_RANGE_CM.max) {
    errors.push('height_out_of_range');
  }
  if (profile.weightKg < WEIGHT_RANGE_KG.min || profile.weightKg > WEIGHT_RANGE_KG.max) {
    errors.push('weight_out_of_range');
  }
  if (
    profile.bodyFatPct !== null &&
    (profile.bodyFatPct < BODY_FAT_RANGE_PCT.min || profile.bodyFatPct > BODY_FAT_RANGE_PCT.max)
  ) {
    errors.push('body_fat_out_of_range');
  }
  return errors;
}
