import type { LocalDate } from '@/calc/types';

// Values are stored with decimals and rounded only for display (CLAUDE.md): calories to
// the unit, macros to the gram (docs/03 §7). Peruvian format: "1,234.5".
const formats = new Map<number, Intl.NumberFormat>();

export function formatNumber(value: number, maxDecimals = 0): string {
  let format = formats.get(maxDecimals);
  if (format === undefined) {
    format = new Intl.NumberFormat('es-PE', { maximumFractionDigits: maxDecimals });
    formats.set(maxDecimals, format);
  }
  // Avoid "-0" when a tiny negative rounds to zero.
  return format.format(value).replace(/^-(?=0(?:\.0+)?$)/, '');
}

export function formatKcal(value: number): string {
  return formatNumber(value, 0);
}

const dateFormat = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "2026-10-11" → "11 de octubre de 2026". A local date has no time zone to shift. */
export function formatLocalDate(date: LocalDate): string {
  const [year, month, day] = date.split('-').map(Number);
  return dateFormat.format(new Date(Date.UTC(year, month - 1, day)));
}

const dayNameFormat = new Intl.DateTimeFormat('es-PE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "2026-10-10" → "sábado, 10 de octubre" (for the day header of the diary). */
export function formatDayName(date: LocalDate): string {
  const [year, month, day] = date.split('-').map(Number);
  return dayNameFormat.format(new Date(Date.UTC(year, month - 1, day)));
}

/** "sábado, 10 de octubre" → "Sábado, 10 de octubre", for a text that opens a title. */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('es-PE') + text.slice(1);
}

const timeFormat = new Intl.DateTimeFormat('es-PE', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
});

/** "19:30" → "7:30 p. m.": the time of a reminder, a local clock time with no zone. */
export function formatTime(time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  return timeFormat.format(new Date(Date.UTC(2026, 0, 1, hour, minute)));
}

const timestampFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short' });

/** A UTC timestamp (created_at, a backup's date) in the phone's time zone. */
export function formatTimestamp(timestamp: string): string {
  return timestampFormat.format(new Date(timestamp));
}
