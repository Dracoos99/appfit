import { addDays, dayKind } from './dates';

describe('addDays', () => {
  it('moves across months and years on the local date text', () => {
    expect(addDays('2026-10-11', -1)).toBe('2026-10-10');
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // leap year
    expect(addDays('2026-03-08', 30)).toBe('2026-04-07');
  });
});

describe('dayKind', () => {
  it('names today, yesterday and tomorrow', () => {
    expect(dayKind('2026-10-11', '2026-10-11')).toBe('today');
    expect(dayKind('2026-10-10', '2026-10-11')).toBe('yesterday');
    expect(dayKind('2026-10-12', '2026-10-11')).toBe('tomorrow');
    expect(dayKind('2026-10-01', '2026-10-11')).toBe('other');
  });
});
