import { localDate, utcTimestamp } from './time';

describe('localDate', () => {
  it('uses the local calendar day, also late at night', () => {
    expect(localDate(new Date(2026, 9, 11, 23, 30))).toBe('2026-10-11');
    expect(localDate(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  });
});

describe('utcTimestamp', () => {
  it('is ISO 8601 in UTC', () => {
    expect(utcTimestamp(new Date(Date.UTC(2026, 9, 12, 4, 30)))).toBe('2026-10-12T04:30:00.000Z');
  });
});
