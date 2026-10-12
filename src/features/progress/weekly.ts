import type { LocalDate } from '@/calc/types';
import { addDays } from '@/features/diary/dates';
import { goalForDay } from '@/features/diary/day-goal';
import {
  sumValues,
  type NutrientKey,
  type Total,
  type ValuedEntry,
} from '@/features/diary/nutrition';

// The week of the Progress tab, Monday to Sunday: totals per day (partial when a value is
// missing, never adding it as 0), the goal that ruled each day, and the average.

type DayGoal = { kcal: number; proteinG: number; fatG: number; carbsG: number };
type GoalRow = {
  startDate: LocalDate;
  targetKcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
};

export type DaySummary = {
  date: LocalDate;
  entryCount: number;
  totals: Record<NutrientKey, Total>;
  goal: DayGoal | null;
};

const AVERAGED = ['energyKcal', 'proteinG', 'fatG', 'carbsTotalG'] as const;
type Averaged = (typeof AVERAGED)[number];

export type WeekSummary = {
  days: DaySummary[];
  /** Days with at least one entry; the averages are over them. */
  loggedDays: number;
  averages: Record<Averaged, Total>;
  goalAverage: DayGoal | null;
};

/** The Monday of the week of a date. */
export function weekStart(date: LocalDate): LocalDate {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}

export function weekDays(start: LocalDate): LocalDate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

const dayGoal = (goal: GoalRow | undefined): DayGoal | null =>
  goal
    ? { kcal: goal.targetKcal, proteinG: goal.proteinG, fatG: goal.fatG, carbsG: goal.carbsG }
    : null;

/** `goals` newest first, as goalsQuery returns them. */
export function weeklySummary(input: {
  start: LocalDate;
  entries: readonly (ValuedEntry & { date: LocalDate })[];
  goals: readonly GoalRow[];
}): WeekSummary {
  const days = weekDays(input.start).map((date): DaySummary => {
    const dayEntries = input.entries.filter((entry) => entry.date === date);
    return {
      date,
      entryCount: dayEntries.length,
      totals: sumValues(dayEntries),
      goal: dayGoal(goalForDay(input.goals, date)),
    };
  });

  const logged = days.filter((day) => day.entryCount > 0);
  const averages = {} as Record<Averaged, Total>;
  for (const key of AVERAGED) {
    const present = logged.flatMap((day) =>
      day.totals[key].value === null ? [] : [day.totals[key].value as number],
    );
    const partial = logged.some((day) => day.totals[key].partial || day.totals[key].value === null);
    averages[key] =
      present.length === 0
        ? { value: null, partial: false }
        : { value: present.reduce((a, b) => a + b, 0) / present.length, partial };
  }

  const goals = logged.flatMap((day) => (day.goal ? [day.goal] : []));
  const mean = (pick: (goal: DayGoal) => number) =>
    goals.reduce((sum, goal) => sum + pick(goal), 0) / goals.length;
  const goalAverage =
    goals.length === 0
      ? null
      : {
          kcal: mean((g) => g.kcal),
          proteinG: mean((g) => g.proteinG),
          fatG: mean((g) => g.fatG),
          carbsG: mean((g) => g.carbsG),
        };

  return { days, loggedDays: logged.length, averages, goalAverage };
}
