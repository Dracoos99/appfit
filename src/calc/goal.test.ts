import { autoMacros } from './macros';
import { computeGoal } from './goal';
import type { ActivityLevel, GoalInput, GoalResult, ProfileInput, Sex } from './types';

const TODAY = '2026-10-11';

function profile(
  sex: Sex,
  age: number,
  weightKg: number,
  heightCm: number,
  activityLevel: ActivityLevel,
  bodyFatPct: number | null = null,
): ProfileInput {
  // Born on 1 January, so the birthday has passed on TODAY.
  return { sex, birthDate: `${2026 - age}-01-01`, heightCm, weightKg, bodyFatPct, activityLevel };
}

function expectNear(actual: number, expected: number, tolerance = 0.1) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

function ok(result: GoalResult) {
  if (result.status !== 'ok') {
    throw new Error(`expected a goal, got a block: ${result.reason}`);
  }
  return result;
}

// docs/03-motor-calculo.md §8, tolerance ±0.1 in every column.
const CASES: {
  name: string;
  profile: ProfileInput;
  goal: GoalInput;
  bmr: number;
  tdee: number;
  target: number;
  protein: number;
  fat: number;
  carbs: number;
}[] = [
  {
    name: 'A: normal path with Mifflin-St Jeor',
    profile: profile('male', 25, 80, 175, 'moderate'),
    goal: { type: 'deficit', ratePct: 0.5 },
    bmr: 1773.75, tdee: 2749.31, target: 2309.31, protein: 153.1, fat: 64.1, carbs: 279.9,
  },
  {
    name: 'B: maintenance',
    profile: profile('female', 30, 62, 160, 'light'),
    goal: { type: 'maintenance', ratePct: null },
    bmr: 1309.0, tdee: 1799.88, target: 1799.88, protein: 99.2, fat: 50.0, carbs: 238.3,
  },
  {
    name: 'C: surplus',
    profile: profile('male', 22, 68, 178, 'high'),
    goal: { type: 'surplus', ratePct: 0.25 },
    bmr: 1687.5, tdee: 2910.94, target: 3097.94, protein: 122.4, fat: 86.1, carbs: 458.5,
  },
  {
    name: 'D: deficit cap, then the 1 200 kcal floor',
    profile: profile('female', 45, 55, 155, 'sedentary'),
    goal: { type: 'deficit', ratePct: 1.0 },
    bmr: 1132.75, tdee: 1359.3, target: 1200.0, protein: 110.0, fat: 33.3, carbs: 115.0,
  },
  {
    name: 'E: Katch-McArdle',
    profile: profile('male', 35, 90, 180, 'moderate', 20),
    goal: { type: 'deficit', ratePct: 0.75 },
    bmr: 1925.2, tdee: 2984.06, target: 2241.56, protein: 162.0, fat: 62.3, carbs: 258.3,
  },
  {
    name: 'G: deficit cap and target below BMR',
    profile: profile('male', 40, 120, 175, 'sedentary'),
    goal: { type: 'deficit', ratePct: 0.5 },
    bmr: 2098.75, tdee: 2518.5, target: 1888.88, protein: 153.1, fat: 52.5, carbs: 201.0,
  },
  {
    name: 'H: recomposition',
    profile: profile('female', 28, 70, 165, 'moderate'),
    goal: { type: 'recomposition', ratePct: null },
    bmr: 1430.25, tdee: 2216.89, target: 1995.2, protein: 136.1, fat: 55.4, carbs: 238.0,
  },
  {
    name: 'I: TDEE already below the floor',
    profile: profile('female', 60, 45, 150, 'sedentary'),
    goal: { type: 'deficit', ratePct: 0.5 },
    bmr: 926.5, tdee: 1111.8, target: 1111.8, protein: 90.0, fat: 30.9, carbs: 118.5,
  },
]; // prettier-ignore

describe('the nine cases of docs/03 §8', () => {
  it.each(CASES)('$name', (c) => {
    const result = ok(computeGoal(c.profile, c.goal, TODAY));
    const macros = autoMacros({
      targetKcal: result.targetKcal,
      goalType: c.goal.type,
      weightKg: c.profile.weightKg,
      heightCm: c.profile.heightCm,
    });
    if (macros.status !== 'ok') {
      throw new Error(macros.reason);
    }

    expectNear(result.energy.bmr, c.bmr);
    expectNear(result.energy.tdee, c.tdee);
    expectNear(result.targetKcal, c.target);
    expectNear(macros.proteinG, c.protein);
    expectNear(macros.fatG, c.fat);
    expectNear(macros.carbsG, c.carbs);
  });

  it('F: BMI 16.53 blocks a deficit (rule 2) and offers maintenance and surplus', () => {
    const result = computeGoal(
      profile('female', 20, 45, 165, 'light'),
      { type: 'deficit', ratePct: 0.5 },
      TODAY,
    );

    expect(result.status).toBe('blocked');
    if (result.status === 'blocked') {
      expect(result.reason).toBe('underweight');
      expectNear(result.energy.bmi, 16.53, 0.01);
      expect(result.allowedGoals).toEqual(['maintenance', 'surplus']);
    }
  });
});

describe('what each case checks', () => {
  it('A: the adjustment is 440 kcal and nothing changes it', () => {
    const result = ok(
      computeGoal(
        profile('male', 25, 80, 175, 'moderate'),
        { type: 'deficit', ratePct: 0.5 },
        TODAY,
      ),
    );
    expectNear(result.requestedAdjustment, 440, 0.001);
    expect(result.adjustments).toEqual([]);
    expect(result.notes).toEqual([]);
  });

  it('D: cap then floor, with the real weekly rate', () => {
    const result = ok(
      computeGoal(
        profile('female', 45, 55, 155, 'sedentary'),
        { type: 'deficit', ratePct: 1.0 },
        TODAY,
      ),
    );
    expectNear(result.requestedAdjustment, 605, 0.001);
    expect(result.adjustments).toEqual(['deficit_cap', 'calorie_floor']);
    expectNear(result.actualRateKgPerWeek, -0.145, 0.001);
    expectNear(result.actualRatePct, 0.26, 0.01);
  });

  it('E: uses Katch-McArdle with 72 kg of fat-free mass', () => {
    const result = ok(
      computeGoal(
        profile('male', 35, 90, 180, 'moderate', 20),
        { type: 'deficit', ratePct: 0.75 },
        TODAY,
      ),
    );
    expect(result.energy.formula).toBe('katch_mcardle');
    expect(result.energy.leanMassKg).toBeCloseTo(72, 6);
  });

  it('G: the cap applies and the target is below BMR, an informative note', () => {
    const result = ok(
      computeGoal(
        profile('male', 40, 120, 175, 'sedentary'),
        { type: 'deficit', ratePct: 0.5 },
        TODAY,
      ),
    );
    expectNear(result.energy.bmi, 39.18, 0.01);
    expectNear(result.requestedAdjustment, 660, 0.001);
    expect(result.adjustments).toEqual(['deficit_cap']);
    expect(result.notes).toEqual(['below_bmr']);
    expectNear(result.actualRateKgPerWeek, -0.572, 0.001);
  });

  it('I: no margin for a safe deficit, so the target is the TDEE and the rate is zero', () => {
    const result = ok(
      computeGoal(
        profile('female', 60, 45, 150, 'sedentary'),
        { type: 'deficit', ratePct: 0.5 },
        TODAY,
      ),
    );
    expect(result.adjustments).toEqual(['floor_above_tdee']);
    expect(result.actualRateKgPerWeek).toBe(0);
  });
});

describe('additional safety cases', () => {
  const minor = { ...profile('male', 25, 70, 175, 'moderate'), birthDate: '2009-06-01' }; // 17

  it.each(['deficit', 'surplus', 'recomposition'] as const)(
    'rule 1: under 18 blocks %s and only offers maintenance',
    (type) => {
      const result = computeGoal(minor, { type, ratePct: type === 'surplus' ? 0.25 : 0.5 }, TODAY);
      expect(result).toMatchObject({
        status: 'blocked',
        reason: 'under_18',
        allowedGoals: ['maintenance'],
      });
    },
  );

  it('rule 1: under 18 still allows maintenance', () => {
    expect(computeGoal(minor, { type: 'maintenance', ratePct: null }, TODAY).status).toBe('ok');
  });

  it('rule 1 comes before rule 2', () => {
    const thinMinor = { ...profile('female', 25, 40, 165, 'light'), birthDate: '2010-01-01' };
    expect(computeGoal(thinMinor, { type: 'deficit', ratePct: 0.5 }, TODAY)).toMatchObject({
      reason: 'under_18',
    });
  });

  it('rule 2: low BMI also blocks recomposition but allows surplus', () => {
    const thin = profile('female', 20, 45, 165, 'light');
    expect(computeGoal(thin, { type: 'recomposition', ratePct: null }, TODAY)).toMatchObject({
      status: 'blocked',
      reason: 'underweight',
    });
    expect(computeGoal(thin, { type: 'surplus', ratePct: 0.25 }, TODAY).status).toBe('ok');
  });

  it('rule 5: a surplus above 20 % of the TDEE is capped', () => {
    // BMR 2473.75, TDEE 2968.5; requested 825 kcal, cap 593.7.
    const result = ok(
      computeGoal(
        profile('male', 25, 150, 175, 'sedentary'),
        { type: 'surplus', ratePct: 0.5 },
        TODAY,
      ),
    );
    expectNear(result.requestedAdjustment, 825, 0.001);
    expect(result.adjustments).toEqual(['surplus_cap']);
    expectNear(result.targetKcal, 3562.2, 0.01);
    expectNear(result.actualRateKgPerWeek, 0.5397, 0.0001);
  });

  it('rule 4: the floor also protects recomposition, never above the TDEE', () => {
    // BMR 937.75, TDEE 1125.3 (BMI 19.98): 90 % would be 1012.8, the floor 1200 > TDEE.
    const result = ok(
      computeGoal(
        profile('female', 70, 48, 155, 'sedentary'),
        { type: 'recomposition', ratePct: null },
        TODAY,
      ),
    );
    expect(result.targetKcal).toBeCloseTo(result.energy.tdee, 6);
    expect(result.adjustments).toEqual(['floor_above_tdee']);
  });

  it('notes an age above 80 without blocking', () => {
    const result = ok(
      computeGoal(
        profile('female', 82, 60, 155, 'light'),
        { type: 'maintenance', ratePct: null },
        TODAY,
      ),
    );
    expect(result.notes).toEqual(['age_over_80']);
  });

  it('rejects a rate that the goal does not offer', () => {
    expect(() =>
      computeGoal(profile('male', 25, 80, 175, 'moderate'), { type: 'deficit', ratePct: 2 }, TODAY),
    ).toThrow();
    expect(() =>
      computeGoal(
        profile('male', 25, 80, 175, 'moderate'),
        { type: 'surplus', ratePct: null },
        TODAY,
      ),
    ).toThrow();
  });
});

describe('a goal over an observed expenditure (phase 7)', () => {
  const woman = profile('female', 30, 70, 165, 'moderate');

  it('uses the given expenditure instead of the activity factor, and says so', () => {
    const result = ok(
      computeGoal(woman, { type: 'maintenance', ratePct: null }, TODAY, { tdee: 2100 }),
    );
    expect(result.energy.tdee).toBe(2100);
    expect(result.energy.tdeeSource).toBe('adaptive');
    expect(result.targetKcal).toBe(2100);
    expect(
      ok(computeGoal(woman, { type: 'maintenance', ratePct: null }, TODAY)).energy.tdeeSource,
    ).toBe('formula');
  });

  it('keeps the safety limits over that expenditure', () => {
    // 1 % of 70 kg per week asks for 770 kcal a day; the cap is 25 % of 1,900.
    const capped = ok(computeGoal(woman, { type: 'deficit', ratePct: 1 }, TODAY, { tdee: 1900 }));
    expect(capped.targetKcal).toBeCloseTo(1900 * 0.75, 10);
    expect(capped.adjustments).toContain('deficit_cap');
    // The floor of 1,200 kcal still protects her.
    const floor = ok(computeGoal(woman, { type: 'deficit', ratePct: 1 }, TODAY, { tdee: 1500 }));
    expect(floor.targetKcal).toBe(1200);
    expect(floor.adjustments).toContain('calorie_floor');
  });
});
