import { ageOn, validateProfile } from './profile';
import type { ProfileInput } from './types';

describe('ageOn', () => {
  it('counts completed years on the calculation date', () => {
    expect(ageOn('2008-10-11', '2026-10-11')).toBe(18); // birthday today
    expect(ageOn('2008-10-12', '2026-10-11')).toBe(17); // tomorrow
    expect(ageOn('2000-02-29', '2026-02-28')).toBe(25);
    expect(ageOn('2000-02-29', '2026-03-01')).toBe(26);
  });
});

describe('validateProfile', () => {
  const valid: ProfileInput = {
    sex: 'female',
    birthDate: '1990-05-20',
    heightCm: 165,
    weightKg: 62,
    bodyFatPct: null,
    activityLevel: 'light',
  };

  it('accepts a valid profile', () => {
    expect(validateProfile(valid, '2026-10-11')).toEqual([]);
  });

  it.each([
    [{ heightCm: 119 }, 'height_out_of_range'],
    [{ heightCm: 231 }, 'height_out_of_range'],
    [{ weightKg: 29.9 }, 'weight_out_of_range'],
    [{ weightKg: 300.1 }, 'weight_out_of_range'],
    [{ bodyFatPct: 2.9 }, 'body_fat_out_of_range'],
    [{ bodyFatPct: 60.1 }, 'body_fat_out_of_range'],
    [{ birthDate: '2008-10-12' }, 'under_18'],
    [{ birthDate: '2026-13-40' }, 'invalid_birth_date'],
  ] as const)('rejects %o with %s', (change, error) => {
    expect(validateProfile({ ...valid, ...change }, '2026-10-11')).toEqual([error]);
  });

  it('accepts the limits of each range', () => {
    expect(
      validateProfile({ ...valid, heightCm: 120, weightKg: 300, bodyFatPct: 3 }, '2026-10-11'),
    ).toEqual([]);
    expect(
      validateProfile({ ...valid, heightCm: 230, weightKg: 30, bodyFatPct: 60 }, '2026-10-11'),
    ).toEqual([]);
  });
});
