import { KCAL_PER_KG } from './constants';
import type { LocalDate } from './types';

// Adaptive expenditure (docs/03 §10, phase 7): the expenditure observed from what the person
// ate and how their weight trend moved, instead of the activity factor. Pure: the caller
// gives the daily trend, the weighing days and the energy of each day.

/** The parameters of docs/03 §10, agreed as they are with the owner. */
export const ADAPTIVE = {
  windowDays: 28,
  minDays: 21,
  minCompleteShare: 0.8,
  minWeighingsPerWeek: 2,
  /** New expenditure = 0.7 × previous + 0.3 × observed. */
  previousWeight: 0.7,
  /** A change never goes beyond 10 % of the previous expenditure. */
  maxChangeShare: 0.1,
} as const;

export type AdaptiveInput = {
  today: LocalDate;
  /** The expenditure of the current goal. */
  previousTdee: number;
  /** The daily trend of weight-trend.ts, oldest first. */
  trend: readonly { date: LocalDate; trendKg: number }[];
  /** Days with at least one weighing. */
  weighingDates: readonly LocalDate[];
  /** Days of the diary: whether they are marked complete and their energy total. */
  days: readonly {
    date: LocalDate;
    complete: boolean;
    energy: { value: number | null; partial: boolean };
  }[];
};

export type InsufficientReason = 'few_days' | 'few_complete_days' | 'few_weighings';

/** What the window has and what it needs, so the screen can say how much is missing. */
export type AdaptiveCounts = {
  windowStart: LocalDate;
  windowEnd: LocalDate;
  elapsedDays: number;
  /** Complete days with an energy total that is not partial. */
  usableDays: number;
  requiredUsableDays: number;
  weighings: number;
  requiredWeighings: number;
};

export type AdaptiveResult =
  | ({ status: 'insufficient'; reasons: InsufficientReason[] } & AdaptiveCounts)
  | ({
      status: 'ok';
      meanIntakeKcal: number;
      trendStartKg: number;
      trendEndKg: number;
      /** Negative when the trend went down. */
      trendChangeKg: number;
      observedTdee: number;
      smoothedTdee: number;
      /** The smoothed expenditure, within 10 % of the previous one. */
      newTdee: number;
      capped: boolean;
    } & AdaptiveCounts);

export function addDaysTo(date: LocalDate, days: number): LocalDate {
  const [year, month, day] = date.split('-').map(Number);
  const moved = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`;
}

function daysBetween(from: LocalDate, to: LocalDate): number {
  const time = (date: LocalDate) => {
    const [year, month, day] = date.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((time(to) - time(from)) / 86_400_000);
}

/** docs/03 §10: intake − trend change × 7,700 / elapsed days. */
export function observedTdee(input: {
  meanIntakeKcal: number;
  trendChangeKg: number;
  elapsedDays: number;
}): number {
  return input.meanIntakeKcal - (input.trendChangeKg * KCAL_PER_KG) / input.elapsedDays;
}

/**
 * The window ends yesterday (today is still being logged) and spans 28 elapsed days, or
 * less when the trend starts later. The elapsed days separate its first and last trend.
 */
export function adaptiveTdee(input: AdaptiveInput): AdaptiveResult {
  const windowEnd = addDaysTo(input.today, -1);
  const earliest = addDaysTo(windowEnd, -ADAPTIVE.windowDays);
  const inWindow = input.trend.filter((p) => p.date >= earliest && p.date <= windowEnd);
  const first = inWindow[0];
  const last = inWindow[inWindow.length - 1];
  const elapsedDays = first && last ? daysBetween(first.date, last.date) : 0;
  const windowStart = first?.date ?? earliest;

  const span = (date: LocalDate) => date >= windowStart && date <= windowEnd;
  const usable = input.days.filter(
    (day) => span(day.date) && day.complete && day.energy.value !== null && !day.energy.partial,
  );
  const weighings = new Set(input.weighingDates.filter(span)).size;

  // With fewer than 21 elapsed days, what is needed is counted over 21.
  const neededDays = Math.max(elapsedDays, ADAPTIVE.minDays);
  const counts: AdaptiveCounts = {
    windowStart,
    windowEnd,
    elapsedDays,
    usableDays: usable.length,
    requiredUsableDays: Math.ceil(ADAPTIVE.minCompleteShare * (neededDays + 1)),
    weighings,
    requiredWeighings: Math.ceil((ADAPTIVE.minWeighingsPerWeek * neededDays) / 7),
  };
  const reasons: InsufficientReason[] = [];
  if (elapsedDays < ADAPTIVE.minDays) reasons.push('few_days');
  if (elapsedDays === 0 || usable.length < ADAPTIVE.minCompleteShare * (elapsedDays + 1)) {
    reasons.push('few_complete_days');
  }
  if (
    elapsedDays === 0 ||
    weighings < Math.ceil((ADAPTIVE.minWeighingsPerWeek * elapsedDays) / 7)
  ) {
    reasons.push('few_weighings');
  }
  if (reasons.length > 0 || !first || !last) {
    return { status: 'insufficient', reasons, ...counts };
  }

  const meanIntakeKcal =
    usable.reduce((sum, day) => sum + (day.energy.value as number), 0) / usable.length;
  const trendChangeKg = last.trendKg - first.trendKg;
  const observed = observedTdee({ meanIntakeKcal, trendChangeKg, elapsedDays });
  const smoothed =
    ADAPTIVE.previousWeight * input.previousTdee + (1 - ADAPTIVE.previousWeight) * observed;
  const low = input.previousTdee * (1 - ADAPTIVE.maxChangeShare);
  const high = input.previousTdee * (1 + ADAPTIVE.maxChangeShare);
  const newTdee = Math.min(high, Math.max(low, smoothed));

  return {
    status: 'ok',
    ...counts,
    meanIntakeKcal,
    trendStartKg: first.trendKg,
    trendEndKg: last.trendKg,
    trendChangeKg,
    observedTdee: observed,
    smoothedTdee: smoothed,
    newTdee,
    capped: newTdee !== smoothed,
  };
}
