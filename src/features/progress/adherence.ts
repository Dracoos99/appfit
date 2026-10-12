import type { LocalDate } from '@/calc/types';
import { addDays } from '@/features/diary/dates';
import { goalForDay } from '@/features/diary/day-goal';
import { sumValues, type Total, type ValuedEntry } from '@/features/diary/nutrition';

// Adherence (docs/04, phase 5): the share of the days marked complete whose energy stayed
// within ±10 % of that day's goal. A complete day without kcal, or with a partial energy
// total (some entry without kcal), cannot be shown to be inside, so it counts as outside.

export const ADHERENCE_RANGE = 0.1;

export type Adherence = {
  completeDays: number;
  withinDays: number;
  /** 0 to 100; null when there are no complete days ("Sin días completos"). */
  pct: number | null;
};

export function adherence(input: {
  today: LocalDate;
  /** 7 or 30: the window ends today, inclusive. */
  windowDays: number;
  completeDates: readonly LocalDate[];
  energyByDay: ReadonlyMap<LocalDate, Total>;
  /** Newest first, as goalsQuery returns them. */
  goals: readonly { startDate: LocalDate; targetKcal: number }[];
}): Adherence {
  const first = addDays(input.today, -(input.windowDays - 1));
  const complete = [...new Set(input.completeDates)].filter(
    (date) => date >= first && date <= input.today,
  );
  const within = complete.filter((date) => {
    const energy = input.energyByDay.get(date);
    const goal = goalForDay(input.goals, date);
    if (!energy || energy.value === null || energy.partial || !goal) return false;
    return Math.abs(energy.value - goal.targetKcal) <= ADHERENCE_RANGE * goal.targetKcal;
  });
  return {
    completeDays: complete.length,
    withinDays: within.length,
    pct: complete.length === 0 ? null : (100 * within.length) / complete.length,
  };
}

/** The energy total of each day that has entries. */
export function energyByDay(
  entries: readonly (ValuedEntry & { date: LocalDate })[],
): Map<LocalDate, Total> {
  const byDay = new Map<LocalDate, (ValuedEntry & { date: LocalDate })[]>();
  for (const entry of entries) {
    byDay.set(entry.date, [...(byDay.get(entry.date) ?? []), entry]);
  }
  return new Map([...byDay].map(([date, list]) => [date, sumValues(list).energyKcal]));
}
