import type { LocalDate } from '@/calc/types';
import { parseDecimal } from '@/features/profile/profile-form';

export const backupFileName = (today: LocalDate) => `appfit-respaldo-${today}.json`;
export const csvFileName = (today: LocalDate) => `appfit-diario-${today}.csv`;
/** The copy saved before a restore replaces the data, in the app's documents folder. */
export const SAFETY_COPY_NAME = 'appfit-antes-de-restaurar.json';

export const WATER_GOAL_RANGE_ML = { min: 500, max: 6000 } as const;

/** The daily water goal in ml, or null when it is not a number within the range. */
export function parseWaterGoal(text: string): number | null {
  const value = parseDecimal(text);
  return value !== null && value >= WATER_GOAL_RANGE_ML.min && value <= WATER_GOAL_RANGE_ML.max
    ? value
    : null;
}
