import type { LocalDate } from '@/calc/types';

/**
 * Moves a local date ("2026-10-11") by whole days. The arithmetic runs on the date's own
 * numbers through Date.UTC, so no time zone or daylight saving can shift the day.
 */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [year, month, day] = date.split('-').map(Number);
  const moved = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`;
}

export type DayKind = 'today' | 'yesterday' | 'tomorrow' | 'other';

export function dayKind(date: LocalDate, today: LocalDate): DayKind {
  if (date === today) return 'today';
  if (date === addDays(today, -1)) return 'yesterday';
  if (date === addDays(today, 1)) return 'tomorrow';
  return 'other';
}
