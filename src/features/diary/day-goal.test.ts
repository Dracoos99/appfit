import { goalForDay } from './day-goal';

// Newest first, as goalsQuery returns them.
const goals = [
  { id: 'march', startDate: '2026-03-01' },
  { id: 'january', startDate: '2026-01-15' },
];

describe('goalForDay', () => {
  it('uses the goal that was in force that day, not the newest one', () => {
    expect(goalForDay(goals, '2026-02-10')?.id).toBe('january');
    expect(goalForDay(goals, '2026-03-01')?.id).toBe('march');
    expect(goalForDay(goals, '2026-10-11')?.id).toBe('march');
  });

  it('compares a day before the first goal with that first goal', () => {
    expect(goalForDay(goals, '2025-12-31')?.id).toBe('january');
  });

  it('has no goal to compare with when there is none', () => {
    expect(goalForDay([], '2026-10-11')).toBeUndefined();
  });
});
