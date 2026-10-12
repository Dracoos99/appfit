import type { ProfileInput } from '@/calc';
import type { Goal } from '@/db/user-repository';

import { buildGoal } from './goal-builder';
import { viewFromBuilt, viewFromGoal } from './goal-view';

const CASE_D: ProfileInput = {
  sex: 'female',
  birthDate: '1981-01-01',
  heightCm: 155,
  weightKg: 55,
  bodyFatPct: null,
  activityLevel: 'sedentary',
};

describe('goal view', () => {
  const built = buildGoal(
    CASE_D,
    { type: 'deficit', ratePct: 1.0 },
    { mode: 'auto', proteinGPerKg: null },
    '2026-10-11',
  );
  if (built.status !== 'ok') throw new Error('expected ok');

  it('explains a preview with its limits and real rate (case D)', () => {
    expect(viewFromBuilt(built, CASE_D)).toMatchObject({
      goalType: 'deficit',
      targetKcal: 1200,
      adjustments: ['deficit_cap', 'calorie_floor'],
      floorKcal: 1200,
      activityFactor: 1.2,
      formula: 'mifflin_st_jeor',
      weightKg: 55,
    });
  });

  it('a stored goal gives the same view as its preview', () => {
    const stored = {
      ...built.data,
      id: 'x',
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    } as Goal;

    expect(viewFromGoal(stored)).toEqual(viewFromBuilt(built, CASE_D));
  });
});
