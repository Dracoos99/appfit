import { formatKcal } from './format';

// Jest uses Node's ICU; the phone uses Android's. The phone check is manual (docs/04, phase 2).
describe('formatKcal', () => {
  it('rounds to whole kcal only for display', () => {
    expect(formatKcal(161)).toBe('161');
    expect(formatKcal(40.5)).toBe('41');
    expect(formatKcal(0)).toBe('0');
  });

  it('uses the Peruvian thousands separator', () => {
    expect(formatKcal(1234.5)).toBe('1,235');
  });
});
