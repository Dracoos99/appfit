import { latestTrend, TREND_FACTOR, trendInRange, weightTrend } from './weight-trend';

const weigh = (date: string, weightKg: number, createdAt = `${date}T12:00:00.000Z`) => ({
  date,
  weightKg,
  createdAt,
});

describe('weightTrend', () => {
  it('reproduces the example of docs/03 §9', () => {
    const trend = weightTrend([
      weigh('2026-10-01', 80.0),
      weigh('2026-10-02', 79.6),
      weigh('2026-10-03', 80.2),
      weigh('2026-10-04', 79.9),
      weigh('2026-10-05', 79.5),
    ]);
    const expected = [80.0, 79.96, 79.984, 79.976, 79.928];
    expect(trend).toHaveLength(5);
    trend.forEach((point, i) => {
      expect(Math.abs(point.trendKg - expected[i])).toBeLessThanOrEqual(0.001);
    });
    expect(TREND_FACTOR).toBe(0.1);
  });

  it('keeps the trend on the days without a weighing', () => {
    const trend = weightTrend([weigh('2026-10-01', 80), weigh('2026-10-04', 79)]);
    expect(trend.map((p) => [p.date, p.weightKg, p.trendKg])).toEqual([
      ['2026-10-01', 80, 80],
      ['2026-10-02', null, 80],
      ['2026-10-03', null, 80],
      ['2026-10-04', 79, 79.9],
    ]);
  });

  it('counts only the last weighing of a day, whatever the order they come in', () => {
    const trend = weightTrend([
      weigh('2026-10-02', 70, '2026-10-02T20:00:00.000Z'),
      weigh('2026-10-01', 80),
      weigh('2026-10-02', 90, '2026-10-02T08:00:00.000Z'),
    ]);
    expect(trend[1]).toEqual({ date: '2026-10-02', weightKg: 70, trendKg: 79 });
  });

  it('extends the series up to a later day', () => {
    const trend = weightTrend([weigh('2026-10-01', 80)], '2026-10-03');
    expect(trend.map((p) => p.date)).toEqual(['2026-10-01', '2026-10-02', '2026-10-03']);
  });

  it('is empty without weighings', () => {
    expect(weightTrend([])).toEqual([]);
    expect(latestTrend([])).toBeNull();
  });

  it('gives the latest trend', () => {
    expect(latestTrend([weigh('2026-10-01', 80), weigh('2026-10-02', 79)])).toBeCloseTo(79.9, 10);
  });
});

describe('trendInRange', () => {
  it('keeps the last days of the trend up to today, computed over the whole history', () => {
    const points = trendInRange(
      [weigh('2026-09-01', 82), weigh('2026-10-01', 80), weigh('2026-10-10', 79)],
      '2026-10-12',
      30,
    );
    expect(points[0].date).toBe('2026-09-13');
    expect(points[points.length - 1].date).toBe('2026-10-12');
    // The trend before the range still counts: it started at 82 on 1 September.
    expect(points[0].trendKg).toBe(82);
    expect(points).toHaveLength(30);
  });

  it('starts at the first weighing when it is inside the range', () => {
    const points = trendInRange([weigh('2026-10-10', 79)], '2026-10-12', 30);
    expect(points.map((p) => p.date)).toEqual(['2026-10-10', '2026-10-11', '2026-10-12']);
  });
});
