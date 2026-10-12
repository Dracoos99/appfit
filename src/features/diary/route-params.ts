import type { LocalDate } from '@/calc/types';
import { MEALS, type Meal } from '@/db/diary-repository';

type Param = string | string[] | undefined;

const single = (value: Param) => (Array.isArray(value) ? value[0] : value);

/** The meal of a route, e.g. /search?meal=lunch; a link with another value falls back. */
export function mealParam(value: Param, fallback: Meal): Meal {
  const meal = single(value);
  return (MEALS as readonly string[]).includes(meal ?? '') ? (meal as Meal) : fallback;
}

/** The local date of a route, e.g. /search?date=2026-10-11. */
export function dateParam(value: Param, fallback: LocalDate): LocalDate {
  const date = single(value);
  return date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : fallback;
}
