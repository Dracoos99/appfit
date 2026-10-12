import type { LocalDate } from '@/calc/types';
import { addDays } from '@/features/diary/dates';

// The smoothed weight of docs/03 §9: trend(today) = trend(yesterday) + 0.1 × (weight − trend).
// The first trend is the first weight; a day without a weighing keeps the trend.

/** A design choice (docs/03 §9): larger reacts faster and filters less. */
export const TREND_FACTOR = 0.1;

export type Weighing = { date: LocalDate; weightKg: number; createdAt: string };
/** One point per calendar day; `weightKg` is null on a day without a weighing. */
export type TrendPoint = { date: LocalDate; weightKg: number | null; trendKg: number };

/** The weight of each day: the last weighing of that day counts. */
function weightByDay(weighings: readonly Weighing[]): Map<LocalDate, number> {
  const sorted = [...weighings].sort((a, b) =>
    a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date),
  );
  const byDay = new Map<LocalDate, number>();
  for (const weighing of sorted) byDay.set(weighing.date, weighing.weightKg);
  return byDay;
}

/** Every day from the first weighing to `until` (or the last weighing). No rounding. */
export function weightTrend(weighings: readonly Weighing[], until?: LocalDate): TrendPoint[] {
  const byDay = weightByDay(weighings);
  const days = [...byDay.keys()];
  if (days.length === 0) return [];
  const last = until !== undefined && until > days[days.length - 1] ? until : days[days.length - 1];

  const points: TrendPoint[] = [];
  let trend: number | null = null;
  for (let date = days[0]; date <= last; date = addDays(date, 1)) {
    const weight = byDay.get(date) ?? null;
    if (weight !== null) {
      trend = trend === null ? weight : trend + TREND_FACTOR * (weight - trend);
    }
    points.push({ date, weightKg: weight, trendKg: trend as number });
  }
  return points;
}

export function latestTrend(weighings: readonly Weighing[]): number | null {
  const points = weightTrend(weighings);
  return points.length === 0 ? null : points[points.length - 1].trendKg;
}

/** The trend of the last `days` days up to today, computed over the whole history. */
export function trendInRange(
  weighings: readonly Weighing[],
  today: LocalDate,
  days: number,
): TrendPoint[] {
  const first = addDays(today, -(days - 1));
  return weightTrend(weighings, today).filter(
    (point) => point.date >= first && point.date <= today,
  );
}
