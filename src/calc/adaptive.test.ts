import { addDaysTo, adaptiveTdee, ADAPTIVE, observedTdee, type AdaptiveInput } from './adaptive';

const TODAY = '2026-10-29';

/**
 * Synthetic data: the window that ends yesterday (28 October) spans 28 elapsed days from
 * 30 September. Every day is complete with `kcal`, there is a weighing every other day,
 * and the trend falls linearly by `trendDrop` kg over the window.
 */
function input(
  overrides: Partial<AdaptiveInput> = {},
  kcal = 2300,
  trendDrop = 1.2,
): AdaptiveInput {
  const days = Array.from({ length: 29 }, (_, i) => addDaysTo('2026-09-30', i));
  return {
    today: TODAY,
    previousTdee: 2630,
    trend: days.map((date, i) => ({ date, trendKg: 80 - (trendDrop * i) / 28 })),
    weighingDates: days.filter((_, i) => i % 2 === 0),
    days: days.map((date) => ({ date, complete: true, energy: { value: kcal, partial: false } })),
    ...overrides,
  };
}

describe('observedTdee', () => {
  it('reproduces the example of docs/03 §10: 2,630 kcal', () => {
    expect(
      observedTdee({ meanIntakeKcal: 2300, trendChangeKg: -1.2, elapsedDays: 28 }),
    ).toBeCloseTo(2630, 10);
  });
});

describe('adaptiveTdee', () => {
  it('uses the parameters of docs/03 §10', () => {
    expect(ADAPTIVE).toEqual({
      windowDays: 28,
      minDays: 21,
      minCompleteShare: 0.8,
      minWeighingsPerWeek: 2,
      previousWeight: 0.7,
      maxChangeShare: 0.1,
    });
  });

  it('reproduces the example of docs/03 §10 over the window that ends yesterday', () => {
    const result = adaptiveTdee(input());
    if (result.status !== 'ok') throw new Error(result.status);
    expect(result.windowStart).toBe('2026-09-30');
    expect(result.windowEnd).toBe('2026-10-28');
    expect(result.elapsedDays).toBe(28);
    expect(result.meanIntakeKcal).toBe(2300);
    expect(result.trendChangeKg).toBeCloseTo(-1.2, 10);
    expect(result.observedTdee).toBeCloseTo(2630, 10);
  });

  it('smooths: 0.7 × previous + 0.3 × observed', () => {
    const result = adaptiveTdee(input({ previousTdee: 2500 }));
    if (result.status !== 'ok') throw new Error(result.status);
    expect(result.smoothedTdee).toBeCloseTo(0.7 * 2500 + 0.3 * result.observedTdee, 10);
    expect(result.newTdee).toBe(result.smoothedTdee);
    expect(result.capped).toBe(false);
  });

  it('never moves more than 10 % of the previous expenditure', () => {
    const up = adaptiveTdee(input({ previousTdee: 2000 }, 3500));
    const down = adaptiveTdee(input({ previousTdee: 3000 }, 1200, -2));
    if (up.status !== 'ok' || down.status !== 'ok') throw new Error('expected estimates');
    expect(up.newTdee).toBeCloseTo(2200, 10);
    expect(up.capped).toBe(true);
    expect(down.newTdee).toBeCloseTo(2700, 10);
    expect(down.capped).toBe(true);
  });

  it('does not estimate with fewer than 21 elapsed days', () => {
    const recent = input();
    const result = adaptiveTdee({ ...recent, trend: recent.trend.slice(-20) });
    expect(result).toMatchObject({ status: 'insufficient', reasons: ['few_days'] });
  });

  it('does not estimate when fewer than 80 % of the days are complete', () => {
    const base = input();
    const days = base.days.map((day, i) => (i < 6 ? { ...day, complete: false } : day));
    // 23 of the 29 days of the window complete: 79.3 %.
    expect(adaptiveTdee({ ...base, days })).toMatchObject({
      status: 'insufficient',
      reasons: ['few_complete_days'],
      usableDays: 23,
      requiredUsableDays: 24,
    });
  });

  it('counts a complete day without kcal, or with partial kcal, as not usable', () => {
    const base = input();
    const days = base.days.map((day, i) =>
      i < 3
        ? { ...day, energy: { value: null, partial: false } }
        : i < 6
          ? { ...day, energy: { value: 1000, partial: true } }
          : day,
    );
    expect(adaptiveTdee({ ...base, days })).toMatchObject({ reasons: ['few_complete_days'] });
  });

  it('does not estimate with fewer than 2 weighings per week', () => {
    const base = input();
    expect(adaptiveTdee({ ...base, weighingDates: base.weighingDates.slice(0, 7) })).toMatchObject({
      status: 'insufficient',
      reasons: ['few_weighings'],
      weighings: 7,
      requiredWeighings: 8,
    });
  });

  it('judges a short window by the minimums it shows, counted over 21 days', () => {
    const base = input();
    // 10 elapsed days, all complete and weighed every other day: enough for 10 days, not 21.
    const result = adaptiveTdee({
      ...base,
      trend: base.trend.slice(-11),
      // Weighings every other day from day 20: 5 in the window, and 21 days need 6.
      weighingDates: base.weighingDates.filter((d) => d >= base.trend[19].date),
    });
    expect(result).toMatchObject({
      status: 'insufficient',
      reasons: ['few_days', 'few_complete_days', 'few_weighings'],
      usableDays: 11,
      requiredUsableDays: 18,
      weighings: 5,
      requiredWeighings: 6,
    });
  });

  it('lists every reason that is missing, and estimates nothing without weighings', () => {
    expect(adaptiveTdee({ ...input(), trend: [], weighingDates: [], days: [] })).toMatchObject({
      status: 'insufficient',
      reasons: ['few_days', 'few_complete_days', 'few_weighings'],
    });
  });
});
