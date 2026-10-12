import { MEALS, type DiaryEntry, type Meal, type Origin } from '@/db/diary-repository';
import { entryValues, NUTRIENT_KEYS, type NutrientKey } from '@/features/diary/nutrition';

// "Exportar diario (CSV)": one row per entry with the values it was logged with. A missing
// value is an empty cell, never 0. Decimal point, RFC 4180 quoting, CRLF lines and a UTF-8
// BOM so Excel reads the accents.

export const CSV_COLUMNS = [
  'date',
  'meal',
  'name',
  'brand',
  'origin',
  'amount',
  'unit',
  ...NUTRIENT_KEYS,
] as const;
export type CsvColumn = (typeof CSV_COLUMNS)[number];

/** The words of the file come from the translations (es-PE.json). */
export type CsvLabels = {
  headers: Record<CsvColumn, string>;
  meal: (meal: Meal) => string;
  origin: (origin: Origin) => string;
};

const UNIT = { '100g': 'g', '100ml': 'ml', entry: '' } as const;

function field(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Up to 4 decimals with a point, without the noise of float products ("563.5"). */
function csvNumber(value: number | null): string {
  return value === null ? '' : String(Math.round(value * 1e4) / 1e4);
}

export function diaryCsv(entries: readonly DiaryEntry[], labels: CsvLabels): string {
  const sorted = entries
    .filter((entry) => entry.deletedAt === null)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) ||
        a.createdAt.localeCompare(b.createdAt),
    );
  const lines = [CSV_COLUMNS.map((column) => field(labels.headers[column])).join(',')];
  for (const entry of sorted) {
    const values = entryValues(entry);
    const cells = [
      entry.date,
      labels.meal(entry.meal),
      entry.name,
      entry.brand ?? '',
      labels.origin(entry.origin),
      csvNumber(entry.amount),
      UNIT[entry.basis],
      ...NUTRIENT_KEYS.map((key: NutrientKey) => csvNumber(values[key])),
    ];
    lines.push(cells.map(field).join(','));
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}
