import { dateParam, mealParam } from './route-params';

describe('route params', () => {
  it('reads a known meal and falls back for anything else', () => {
    expect(mealParam('lunch', 'snacks')).toBe('lunch');
    expect(mealParam(['dinner', 'lunch'], 'snacks')).toBe('dinner');
    expect(mealParam('brunch', 'snacks')).toBe('snacks');
    expect(mealParam(undefined, 'breakfast')).toBe('breakfast');
  });

  it('reads a local date and falls back for anything else', () => {
    expect(dateParam('2026-10-11', '2026-01-01')).toBe('2026-10-11');
    expect(dateParam('2026-10-11T05:00:00Z', '2026-01-01')).toBe('2026-01-01');
    expect(dateParam(undefined, '2026-01-01')).toBe('2026-01-01');
  });
});
