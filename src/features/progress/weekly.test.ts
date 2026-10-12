import type { ValuedEntry } from '@/features/diary/nutrition';

import { weekDays, weekStart, weeklySummary } from './weekly';

const entry = (date: string, values: Partial<ValuedEntry> = {}) => ({
  date,
  basis: 'entry' as const,
  amount: null,
  energyKcal: 500,
  proteinG: 30,
  fatG: 20,
  carbsTotalG: 50,
  carbsAvailG: null,
  fiberG: null,
  sugarsG: null,
  satFatG: null,
  sodiumMg: null,
  ...values,
});

const goal = (startDate: string, targetKcal: number) => ({
  startDate,
  targetKcal,
  proteinG: 120,
  fatG: 60,
  carbsG: 200,
});

describe('weekStart and weekDays', () => {
  it('starts the week on Monday', () => {
    expect(weekStart('2026-10-12')).toBe('2026-10-12'); // Monday
    expect(weekStart('2026-10-18')).toBe('2026-10-12'); // Sunday
    expect(weekStart('2026-10-01')).toBe('2026-09-28'); // Thursday, across months
    expect(weekDays('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });
});

describe('weeklySummary', () => {
  const goals = [goal('2026-10-15', 1800), goal('2026-01-01', 2000)]; // newest first

  it('adds up each day with the goal that ruled it', () => {
    const week = weeklySummary({
      start: '2026-10-12',
      entries: [entry('2026-10-12'), entry('2026-10-12'), entry('2026-10-16', { energyKcal: 700 })],
      goals,
    });
    expect(week.days).toHaveLength(7);
    expect(week.days[0]).toMatchObject({
      date: '2026-10-12',
      entryCount: 2,
      totals: { energyKcal: { value: 1000, partial: false } },
      goal: { kcal: 2000 },
    });
    expect(week.days[1]).toMatchObject({ entryCount: 0, goal: { kcal: 2000 } });
    expect(week.days[4]).toMatchObject({
      totals: { energyKcal: { value: 700 } },
      goal: { kcal: 1800 },
    });
  });

  it('averages over the days with entries, and the goals of those days', () => {
    const week = weeklySummary({
      start: '2026-10-12',
      entries: [entry('2026-10-12'), entry('2026-10-12'), entry('2026-10-16', { energyKcal: 700 })],
      goals,
    });
    expect(week.loggedDays).toBe(2);
    expect(week.averages.energyKcal).toEqual({ value: 850, partial: false });
    expect(week.averages.proteinG).toEqual({ value: 45, partial: false });
    expect(week.goalAverage).toEqual({ kcal: 1900, proteinG: 120, fatG: 60, carbsG: 200 });
  });

  it('marks a partial day and a partial average, never adding a missing value as 0', () => {
    const week = weeklySummary({
      start: '2026-10-12',
      entries: [entry('2026-10-12', { proteinG: null }), entry('2026-10-12'), entry('2026-10-13')],
      goals,
    });
    expect(week.days[0].totals.proteinG).toEqual({ value: 30, partial: true });
    expect(week.averages.proteinG).toEqual({ value: 30, partial: true });
  });

  it('has no averages without entries', () => {
    const week = weeklySummary({ start: '2026-10-12', entries: [], goals });
    expect(week.loggedDays).toBe(0);
    expect(week.averages.energyKcal).toEqual({ value: null, partial: false });
    expect(week.goalAverage).toBeNull();
  });

  it('works without any goal', () => {
    const week = weeklySummary({ start: '2026-10-12', entries: [entry('2026-10-12')], goals: [] });
    expect(week.days[0].goal).toBeNull();
    expect(week.goalAverage).toBeNull();
  });
});
