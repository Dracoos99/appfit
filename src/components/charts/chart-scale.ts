import type { LocalDate } from '@/calc/types';

// Scales and labels of the charts, with the rules of the guide (docs/estilos/01-reglas.md,
// 46 to 51): three grid lines at most, three time labels on the phone, an axis that follows
// what is read, and never a single mark or a repeated label.

export type Axis = { min: number; max: number; ticks: number[] };

const MAX_LINES = 3;

/** Round a float to the precision of the step, so 0.1 + 0.2 shows as 0.3. */
const clean = (value: number, step: number) => {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  return Number(value.toFixed(decimals));
};

/**
 * An axis over [min, max] with a 5 % margin (none under zero for bars) and two or three
 * round grid lines inside it (steps of 1, 2 or 5 × 10ⁿ).
 */
export function niceAxis(min: number, max: number, options: { fromZero?: boolean } = {}): Axis {
  if (max - min <= 0) {
    const pad = Math.max(Math.abs(min) * 0.01, 0.5);
    return niceAxis(options.fromZero ? 0 : min - pad, max + pad, options);
  }
  const margin = (max - min) * 0.05;
  let low = options.fromZero ? 0 : min - margin;
  let high = max + margin;
  for (let power = Math.floor(Math.log10(high - low)) - 1; ; power++) {
    for (const base of [1, 2, 5]) {
      const step = base * 10 ** power;
      const first = Math.ceil(low / step - 1e-9) * step;
      const lines = Math.floor((high - first) / step + 1e-9) + 1;
      if (lines > MAX_LINES) continue;
      if (lines === 1) {
        // A single mark says nothing (rule 51): stretch the axis to the nearer round value.
        const below = !options.fromZero && first - low < high - first;
        const other = below ? first - step : first + step;
        if (below) low = other;
        else high = other;
        const ticks = [Math.min(first, other), Math.max(first, other)].map((t) => clean(t, step));
        return { min: low, max: high, ticks };
      }
      const ticks = Array.from({ length: lines }, (_, i) => clean(first + i * step, step));
      return { min: low, max: high, ticks };
    }
  }
}

/**
 * The axis is built from the values that are read (the trend, the bars) and a value that
 * must show (the goal line). The detail drawn behind (raw weights) does not move it.
 */
export function valueAxis(input: {
  read: readonly number[];
  detail?: readonly number[];
  include?: number | null;
  fromZero?: boolean;
}): Axis {
  const values = [...input.read];
  if (input.include !== undefined && input.include !== null) values.push(input.include);
  if (input.fromZero) values.push(0);
  if (values.length === 0) return niceAxis(0, 1);
  return niceAxis(Math.min(...values), Math.max(...values), { fromZero: input.fromZero });
}

/** A value on the axis, as a pixel between range[0] (axis.min) and range[1] (axis.max). */
export function scale(value: number, axis: { min: number; max: number }, range: [number, number]) {
  const t = (value - axis.min) / (axis.max - axis.min);
  return range[0] + t * (range[1] - range[0]);
}

/** At most three time labels: the first day, the middle one and the last. */
export function timeLabels(
  dates: readonly LocalDate[],
  months: readonly string[],
): { index: number; label: string }[] {
  if (dates.length === 0) return [];
  const indexes = [...new Set([0, Math.floor((dates.length - 1) / 2), dates.length - 1])];
  const parts = (date: LocalDate) => date.split('-').map(Number);
  const firstYear = parts(dates[0])[0];
  const lastYear = parts(dates[dates.length - 1])[0];
  const short = dates.length <= 62;

  const labels: { index: number; label: string }[] = [];
  for (const index of indexes) {
    const [year, month, day] = parts(dates[index]);
    const name = months[month - 1];
    const label = short ? `${day} ${name}` : firstYear !== lastYear ? `${name} ${year}` : name;
    if (!labels.some((l) => l.label === label)) labels.push({ index, label });
  }
  return labels;
}

/** "6 oct": a day with the short month, for chart labels and the week title. */
export function shortDate(date: LocalDate, months: readonly string[]): string {
  const [, month, day] = date.split('-').map(Number);
  return `${day} ${months[month - 1]}`;
}
