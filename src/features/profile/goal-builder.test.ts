import type { ProfileInput } from '@/calc';
import type { Goal } from '@/db/user-repository';

import { buildGoal, configFromGoal, keptTdee } from './goal-builder';

const TODAY = '2026-10-11';
const CASE_A: ProfileInput = {
  sex: 'male',
  birthDate: '2001-01-01',
  heightCm: 175,
  weightKg: 80,
  bodyFatPct: null,
  activityLevel: 'moderate',
};

describe('buildGoal', () => {
  it('builds the goal row with the macros and a copy of the inputs (case A)', () => {
    const built = buildGoal(
      CASE_A,
      { type: 'deficit', ratePct: 0.5 },
      { mode: 'auto', proteinGPerKg: null },
      TODAY,
    );

    expect(built.status).toBe('ok');
    if (built.status !== 'ok') return;
    expect(built.data).toMatchObject({
      startDate: TODAY,
      goalType: 'deficit',
      ratePct: 0.5,
      macroMode: 'auto',
      proteinGPerKg: 2.0,
      proteinPct: null,
      inputSex: 'male',
      inputAge: 25,
      inputWeightKg: 80,
      inputHeightCm: 175,
      inputBodyFatPct: null,
      inputActivityLevel: 'moderate',
      formula: 'mifflin_st_jeor',
      adjustments: '[]',
      notes: '[]',
    });
    expect(built.data.targetKcal).toBeCloseTo(2309.31, 1);
    expect(built.data.proteinG).toBeCloseTo(153.1, 1);
    expect(built.data.fatG).toBeCloseTo(64.1, 1);
    expect(built.data.carbsG).toBeCloseTo(279.9, 1);
    expect(built.data.bmr).toBeCloseTo(1773.75, 6);
  });

  it('stores the safety adjustments and the real rate (case D)', () => {
    const built = buildGoal(
      {
        ...CASE_A,
        sex: 'female',
        birthDate: '1981-01-01',
        heightCm: 155,
        weightKg: 55,
        activityLevel: 'sedentary',
      },
      { type: 'deficit', ratePct: 1.0 },
      { mode: 'auto', proteinGPerKg: null },
      TODAY,
    );

    expect(built.status === 'ok' && JSON.parse(built.data.adjustments)).toEqual([
      'deficit_cap',
      'calorie_floor',
    ]);
    expect(built.status === 'ok' && built.data.actualRateKgPerWeek).toBeCloseTo(-0.145, 3);
  });

  it('passes a block through, with the goals that are allowed', () => {
    const built = buildGoal(
      {
        ...CASE_A,
        sex: 'female',
        birthDate: '2006-01-01',
        heightCm: 165,
        weightKg: 45,
        activityLevel: 'light',
      },
      { type: 'deficit', ratePct: 0.5 },
      { mode: 'auto', proteinGPerKg: null },
      TODAY,
    );

    expect(built).toMatchObject({ status: 'blocked', result: { reason: 'underweight' } });
  });

  it('reports macros that cannot be saved', () => {
    const built = buildGoal(
      CASE_A,
      { type: 'maintenance', ratePct: null },
      { mode: 'percent', proteinPct: 30, fatPct: 30, carbsPct: 30 },
      TODAY,
    );

    expect(built).toMatchObject({ status: 'invalid_macros', reason: 'percentages_not_100' });
  });

  it('keeps the percentages in percent mode', () => {
    const built = buildGoal(
      CASE_A,
      { type: 'maintenance', ratePct: null },
      { mode: 'percent', proteinPct: 30, fatPct: 25, carbsPct: 45 },
      TODAY,
    );

    expect(built.status === 'ok' && built.data).toMatchObject({
      macroMode: 'percent',
      proteinPct: 30,
      fatPct: 25,
      carbsPct: 45,
      proteinGPerKg: null,
    });
  });
});

describe('configFromGoal', () => {
  it('recovers the goal and macro settings of a stored row', () => {
    const built = buildGoal(
      CASE_A,
      { type: 'surplus', ratePct: 0.25 },
      { mode: 'auto', proteinGPerKg: 2.2 },
      TODAY,
    );
    if (built.status !== 'ok') throw new Error('expected ok');
    const stored = {
      ...built.data,
      id: 'x',
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    } as Goal;

    expect(configFromGoal(stored)).toEqual({
      goal: { type: 'surplus', ratePct: 0.25 },
      macros: { mode: 'auto', proteinGPerKg: 2.2 },
    });
  });
});

describe('keptTdee', () => {
  it('keeps an accepted adaptive expenditure and nothing from the formula', () => {
    expect(keptTdee({ tdee: 2630, tdeeSource: 'adaptive' })).toEqual({ tdee: 2630 });
    expect(keptTdee({ tdee: 2400, tdeeSource: 'formula' })).toEqual({});
  });
});
