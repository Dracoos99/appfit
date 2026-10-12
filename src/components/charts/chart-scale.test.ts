import { addDays } from '@/features/diary/dates';

import { niceAxis, scale, timeLabels, valueAxis } from './chart-scale';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
const days = (from: string, count: number) =>
  Array.from({ length: count }, (_, i) => addDays(from, i));

describe('niceAxis', () => {
  it('has two or three round grid lines inside an axis that covers the values', () => {
    for (const [min, max] of [
      [79.5, 80.2],
      [62.3, 71.9],
      [0, 2140],
      [1480, 1520],
      [0.2, 0.3],
      [64.98, 65.01],
    ]) {
      const axis = niceAxis(min, max);
      expect(axis.ticks.length).toBeGreaterThanOrEqual(2);
      expect(axis.ticks.length).toBeLessThanOrEqual(3);
      expect(new Set(axis.ticks).size).toBe(axis.ticks.length);
      expect(axis.min).toBeLessThanOrEqual(min);
      expect(axis.max).toBeGreaterThanOrEqual(max);
      for (const tick of axis.ticks) {
        expect(tick).toBeGreaterThanOrEqual(axis.min - 1e-9);
        expect(tick).toBeLessThanOrEqual(axis.max + 1e-9);
      }
    }
    expect(niceAxis(79.5, 80.2).ticks).toEqual([79.5, 80]);
    expect(niceAxis(0, 2140, { fromZero: true })).toEqual({
      min: 0,
      max: 2247,
      ticks: [0, 1000, 2000],
    });
  });

  it('gives a flat series a span instead of a single mark', () => {
    const axis = niceAxis(80, 80);
    expect(axis.ticks.length).toBeGreaterThanOrEqual(2);
    expect(axis.min).toBeLessThan(80);
    expect(axis.max).toBeGreaterThan(80);
  });
});

describe('valueAxis', () => {
  it('follows what is read: an isolated spike of the raw weights does not flatten the trend', () => {
    const trend = [80, 79.96, 79.98, 79.9];
    const withSpike = valueAxis({ read: trend, detail: [80, 79.6, 86, 79.5] });
    expect(withSpike.max).toBeLessThan(86);
    expect(withSpike).toEqual(valueAxis({ read: trend, detail: [] }));
  });

  it('starts at zero for bars and includes the goal line', () => {
    const axis = valueAxis({ read: [1500, 1700, 1650], fromZero: true, include: 2200 });
    expect(axis.min).toBe(0);
    expect(axis.max).toBeGreaterThanOrEqual(2200);
  });
});

describe('scale', () => {
  it('maps the axis onto pixels, top to bottom', () => {
    expect(scale(80, { min: 79, max: 81 }, [100, 0])).toBe(50);
    expect(scale(79, { min: 79, max: 81 }, [100, 0])).toBe(100);
  });
});

describe('timeLabels', () => {
  it('labels a week with three days', () => {
    expect(timeLabels(days('2026-10-06', 7), MONTHS)).toEqual([
      { index: 0, label: '6 oct' },
      { index: 3, label: '9 oct' },
      { index: 6, label: '12 oct' },
    ]);
  });

  it('labels a year with three distinct months, with the year when it changes', () => {
    const labels = timeLabels(days('2025-10-13', 365), MONTHS);
    expect(labels.map((l) => l.label)).toEqual(['oct 2025', 'abr 2026', 'oct 2026']);
    expect(labels.map((l) => l.index)).toEqual([0, 182, 364]);
  });

  it('labels three months within a year with the month only', () => {
    expect(timeLabels(days('2026-01-01', 90), MONTHS).map((l) => l.label)).toEqual([
      'ene',
      'feb',
      'mar',
    ]);
  });

  it('never repeats a label', () => {
    expect(timeLabels(days('2026-10-01', 2), MONTHS)).toEqual([
      { index: 0, label: '1 oct' },
      { index: 1, label: '2 oct' },
    ]);
    expect(timeLabels(days('2026-10-01', 1), MONTHS)).toEqual([{ index: 0, label: '1 oct' }]);
    expect(timeLabels([], MONTHS)).toEqual([]);
  });
});
