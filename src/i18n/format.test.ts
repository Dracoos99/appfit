import {
  capitalize,
  formatDayName,
  formatKcal,
  formatLocalDate,
  formatNumber,
  formatTime,
  formatTimestamp,
} from './format';

// Jest uses Node's ICU; the phone uses Android's. The phone check is manual (docs/04, phase 2).
describe('formatKcal', () => {
  it('rounds to whole kcal only for display', () => {
    expect(formatKcal(161)).toBe('161');
    expect(formatKcal(40.5)).toBe('41');
    expect(formatKcal(0)).toBe('0');
  });

  it('uses the Peruvian thousands separator', () => {
    expect(formatKcal(1234.5)).toBe('1,235');
    expect(formatKcal(2309.3125)).toBe('2,309');
  });
});

describe('formatNumber', () => {
  it('keeps up to the given decimals with a point', () => {
    expect(formatNumber(79.5, 1)).toBe('79.5');
    expect(formatNumber(1234.56, 1)).toBe('1,234.6');
    expect(formatNumber(0.1448, 2)).toBe('0.14');
    expect(formatNumber(80, 1)).toBe('80');
  });

  it('never shows minus zero', () => {
    expect(formatNumber(-0.0001, 2)).toBe('0');
  });
});

describe('formatLocalDate', () => {
  it('writes the date in Spanish without shifting the day', () => {
    expect(formatLocalDate('2026-10-11')).toBe('11 de octubre de 2026');
    expect(formatLocalDate('2026-01-01')).toBe('1 de enero de 2026');
  });
});

describe('formatDayName', () => {
  it('writes the weekday and the date in Spanish', () => {
    expect(formatDayName('2026-10-10')).toBe('sábado, 10 de octubre');
  });

  it('starts with a capital letter when it is a title', () => {
    expect(capitalize(formatDayName('2026-10-10'))).toBe('Sábado, 10 de octubre');
  });
});

describe('formatTime', () => {
  it('shows a reminder time as the clock of Peru does', () => {
    expect(formatTime('08:00')).toMatch(/^8:00\s?a/);
    expect(formatTime('19:30')).toMatch(/^7:30\s?p/);
  });
});

describe('formatTimestamp', () => {
  it('shows a UTC timestamp as a local date and time', () => {
    expect(formatTimestamp('2026-10-12T15:00:00.000Z')).toMatch(/2026/);
  });
});
