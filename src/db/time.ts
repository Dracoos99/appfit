import type { LocalDate } from '@/calc/types';

/**
 * The local calendar day of a moment ("2026-10-11"). A record made at 11 p.m. in Lima
 * belongs to that day, so it is never derived from the UTC timestamp (CLAUDE.md).
 */
export function localDate(moment: Date): LocalDate {
  const year = moment.getFullYear();
  const month = String(moment.getMonth() + 1).padStart(2, '0');
  const day = String(moment.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** created_at, updated_at and deleted_at: UTC, ISO 8601. */
export function utcTimestamp(moment: Date): string {
  return moment.toISOString();
}
