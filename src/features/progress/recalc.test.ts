import { recalcSuggestion } from './recalc';

describe('recalcSuggestion', () => {
  it('suggests recalculating when the trend moved more than 2 % from the goal weight', () => {
    expect(recalcSuggestion({ trendKg: 78.39, goalWeightKg: 80 })).toEqual({
      suggest: true,
      changePct: expect.closeTo(-2.0125, 6),
    });
    expect(recalcSuggestion({ trendKg: 81.7, goalWeightKg: 80 }).suggest).toBe(true);
  });

  it('does not suggest it at exactly 2 % or less', () => {
    expect(recalcSuggestion({ trendKg: 78.4, goalWeightKg: 80 }).suggest).toBe(false);
    expect(recalcSuggestion({ trendKg: 81.6, goalWeightKg: 80 }).suggest).toBe(false);
    expect(recalcSuggestion({ trendKg: 80, goalWeightKg: 80 })).toEqual({
      suggest: false,
      changePct: 0,
    });
  });

  it('does not suggest anything without a trend', () => {
    expect(recalcSuggestion({ trendKg: null, goalWeightKg: 80 })).toEqual({
      suggest: false,
      changePct: null,
    });
  });
});
