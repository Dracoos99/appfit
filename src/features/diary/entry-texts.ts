import type { TFunction } from 'i18next';

import { formatKcal, formatNumber } from '@/i18n/format';

import type { Total } from './nutrition';

/** "350 g", "250 ml" or "Ingreso rápido". */
export function amountText(
  t: TFunction,
  entry: { basis: '100g' | '100ml' | 'entry'; amount: number | null },
): string {
  if (entry.basis === 'entry' || entry.amount === null) {
    return t('diary.quickEntry');
  }
  const value = formatNumber(entry.amount, 1);
  return entry.basis === '100ml'
    ? t('diary.amountMl', { value })
    : t('diary.amountGrams', { value });
}

/** "563 kcal" or "Sin dato": a missing value is never shown as zero. */
export function kcalText(t: TFunction, kcal: number | null): string {
  return kcal === null ? t('common.noData') : t('common.kcal', { value: formatKcal(kcal) });
}

/** A day total: its value, "Sin dato" when no entry has it, "(parcial)" when some miss it. */
export function totalText(t: TFunction, total: Total, format: (value: number) => string): string {
  if (total.value === null) {
    return t('common.noData');
  }
  return total.partial ? `${format(total.value)} (${t('diary.partial')})` : format(total.value);
}
