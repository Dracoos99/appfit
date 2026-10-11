import { autoMacros, fiberGoal, manualMacros, percentMacros, referenceWeight } from './macros';

describe('referenceWeight', () => {
  it('is the smaller of the current weight and the weight at a BMI of 25', () => {
    expect(referenceWeight(80, 175)).toBeCloseTo(76.5625, 6); // case A
    expect(referenceWeight(62, 160)).toBe(62); // case B
  });
});

describe('fiberGoal', () => {
  it('is 14 g per 1000 kcal', () => {
    expect(fiberGoal(2000)).toBeCloseTo(28, 6);
  });
});

describe('autoMacros', () => {
  const base = { targetKcal: 2000, goalType: 'maintenance' as const, weightKg: 70, heightCm: 175 };

  it('lets the person change protein per kg within 1.2 and 3.0', () => {
    const result = autoMacros({ ...base, proteinGPerKg: 2.2 });
    expect(result).toMatchObject({ status: 'ok', proteinGPerKg: 2.2 });
    if (result.status === 'ok') {
      expect(result.proteinG).toBeCloseTo(154, 6);
    }
  });

  it.each([1.1, 3.1])('rejects %s g/kg of protein', (proteinGPerKg) => {
    expect(autoMacros({ ...base, proteinGPerKg })).toEqual({
      status: 'invalid',
      reason: 'protein_out_of_range',
    });
  });

  it('rejects a configuration that leaves carbohydrates negative', () => {
    // On 1000 kcal: 3.0 g/kg of 70 kg = 210 g (840 kcal) + fat 0.6 g/kg = 42 g (378 kcal).
    expect(autoMacros({ ...base, targetKcal: 1000, proteinGPerKg: 3.0 })).toEqual({
      status: 'invalid',
      reason: 'negative_carbs',
    });
  });

  it('includes fiber', () => {
    const result = autoMacros(base);
    expect(result.status === 'ok' && result.fiberG).toBeCloseTo(28, 6);
  });
});

describe('percentMacros', () => {
  it('splits the target by percentage of kcal', () => {
    const result = percentMacros(2000, { proteinPct: 30, fatPct: 25, carbsPct: 45 });
    expect(result).toMatchObject({ status: 'ok' });
    if (result.status === 'ok') {
      expect(result.proteinG).toBeCloseTo(150, 6); // 600 kcal / 4
      expect(result.fatG).toBeCloseTo(55.5556, 3); // 500 kcal / 9
      expect(result.carbsG).toBeCloseTo(225, 6); // 900 kcal / 4
      expect(result.fiberG).toBeCloseTo(28, 6);
    }
  });

  it.each([
    { proteinPct: 30, fatPct: 25, carbsPct: 40 },
    { proteinPct: 40, fatPct: 30, carbsPct: 40 },
  ])('rejects percentages that do not add up to 100: %o', (split) => {
    expect(percentMacros(2000, split)).toEqual({
      status: 'invalid',
      reason: 'percentages_not_100',
    });
  });

  it('rejects a negative percentage', () => {
    expect(percentMacros(2000, { proteinPct: 60, fatPct: -10, carbsPct: 50 })).toEqual({
      status: 'invalid',
      reason: 'negative_value',
    });
  });
});

describe('manualMacros', () => {
  it('shows the difference between the energy of the macros and the target', () => {
    const result = manualMacros(2000, { proteinG: 150, fatG: 60, carbsG: 200 });
    // 600 + 540 + 800 = 1940 kcal
    expect(result).toMatchObject({ status: 'ok', macrosKcal: 1940, differenceKcal: -60 });
  });

  it('rejects negative grams', () => {
    expect(manualMacros(2000, { proteinG: 150, fatG: -1, carbsG: 200 })).toEqual({
      status: 'invalid',
      reason: 'negative_value',
    });
  });
});
