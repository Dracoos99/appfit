import { adherence, energyByDay } from './adherence';

const goals = [{ startDate: '2026-01-01', targetKcal: 2000 }];
const TODAY = '2026-10-12';

function run(days: Record<string, number | null>, complete: string[], window = 7) {
  return adherence({
    today: TODAY,
    windowDays: window,
    completeDates: complete,
    energyByDay: new Map(
      Object.entries(days).map(([date, kcal]) => [date, { value: kcal, partial: false }]),
    ),
    goals,
  });
}

describe('adherence', () => {
  it('counts the complete days whose energy is within ±10 % of their goal', () => {
    const result = run(
      {
        '2026-10-12': 2000,
        '2026-10-11': 1800, // exactly −10 %: inside
        '2026-10-10': 2200, // exactly +10 %: inside
        '2026-10-09': 1799, // outside
        '2026-10-08': 2500, // outside, but not marked complete
      },
      ['2026-10-12', '2026-10-11', '2026-10-10', '2026-10-09'],
    );
    expect(result).toEqual({ completeDays: 4, withinDays: 3, pct: 75 });
  });

  it('ignores days that are not marked complete and days outside the window', () => {
    const result = run({ '2026-10-12': 2000, '2026-10-05': 2000, '2026-10-06': 2000 }, [
      '2026-10-12',
      '2026-10-05',
      '2026-10-06',
    ]);
    // The last 7 days are 6 to 12 October.
    expect(result).toEqual({ completeDays: 2, withinDays: 2, pct: 100 });
  });

  it('counts a complete day without kcal as outside the range', () => {
    expect(run({ '2026-10-12': null }, ['2026-10-12', '2026-10-11'])).toEqual({
      completeDays: 2,
      withinDays: 0,
      pct: 0,
    });
  });

  it('counts a day with a partial energy total as outside the range', () => {
    const result = adherence({
      today: TODAY,
      windowDays: 7,
      completeDates: ['2026-10-12'],
      energyByDay: new Map([['2026-10-12', { value: 2000, partial: true }]]),
      goals,
    });
    expect(result.withinDays).toBe(0);
  });

  it('says there are no complete days instead of 0 %', () => {
    expect(run({ '2026-10-12': 2000 }, [])).toEqual({ completeDays: 0, withinDays: 0, pct: null });
  });

  it('uses the goal that ruled each day', () => {
    const result = adherence({
      today: TODAY,
      windowDays: 30,
      completeDates: ['2026-10-12', '2026-09-20'],
      energyByDay: new Map([
        ['2026-10-12', { value: 1500, partial: false }],
        ['2026-09-20', { value: 1500, partial: false }],
      ]),
      goals: [
        { startDate: '2026-10-01', targetKcal: 1500 },
        { startDate: '2026-01-01', targetKcal: 2500 },
      ],
    });
    expect(result).toEqual({ completeDays: 2, withinDays: 1, pct: 50 });
  });
});

describe('energyByDay', () => {
  it('adds up the energy of each day, partial when an entry lacks it', () => {
    const entry = (date: string, energyKcal: number | null) => ({
      date,
      basis: 'entry' as const,
      amount: null,
      energyKcal,
      proteinG: null,
      fatG: null,
      carbsTotalG: null,
      carbsAvailG: null,
      fiberG: null,
      sugarsG: null,
      satFatG: null,
      sodiumMg: null,
    });
    const byDay = energyByDay([
      entry('2026-10-11', 500),
      entry('2026-10-11', 700),
      entry('2026-10-12', null),
      entry('2026-10-12', 300),
    ]);
    expect(byDay.get('2026-10-11')).toEqual({ value: 1200, partial: false });
    expect(byDay.get('2026-10-12')).toEqual({ value: 300, partial: true });
    expect(byDay.has('2026-10-10')).toBe(false);
  });
});
