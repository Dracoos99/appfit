import { addDaysTo } from '@/calc/adaptive';
import { addEntry, setDayComplete } from '@/db/diary-repository';
import { createTestUserDb, testEnv } from '@/db/testing/test-user-db';
import {
  addWeight,
  getCurrentGoal,
  getProfile,
  saveOnboarding,
  type GoalData,
} from '@/db/user-repository';
import { quickEntry } from '@/features/diary/entry-from-food';

import { adaptiveProposal, proposalInputFrom } from './adaptive-proposal';

const TODAY = '2026-10-29';

function goalData(overrides: Partial<GoalData> = {}): GoalData {
  return {
    startDate: '2026-09-01',
    goalType: 'maintenance',
    ratePct: null,
    targetKcal: 2400,
    macroMode: 'auto',
    proteinG: 130,
    fatG: 67,
    carbsG: 300,
    fiberG: 34,
    proteinGPerKg: 1.6,
    proteinPct: null,
    fatPct: null,
    carbsPct: null,
    inputSex: 'male',
    inputAge: 36,
    inputWeightKg: 80,
    inputHeightCm: 175,
    inputBodyFatPct: null,
    inputActivityLevel: 'moderate',
    formula: 'mifflin_st_jeor',
    bmr: 1730,
    tdee: 2400,
    tdeeSource: 'formula',
    requestedAdjustment: 0,
    adjustments: '[]',
    notes: '[]',
    actualRateKgPerWeek: 0,
    ...overrides,
  };
}

/**
 * Four weeks of complete days at `kcal`, weighing every other day with the weight falling
 * by `drop` kg over the 28 days before today.
 */
function scenario(options: { kcal?: number; drop?: number; goal?: Partial<GoalData> } = {}) {
  const { kcal = 2300, drop = 1.2 } = options;
  const db = createTestUserDb();
  const env = testEnv();
  saveOnboarding(db, env, {
    profile: {
      sex: 'male',
      birthDate: '1990-01-01',
      heightCm: 175,
      bodyFatPct: null,
      activityLevel: 'moderate',
    },
    weight: { date: '2026-08-01', weightKg: 80 },
    goal: goalData(options.goal),
  });
  for (let i = 0; i <= 28; i++) {
    const date = addDaysTo('2026-09-30', i);
    addEntry(
      db,
      env,
      quickEntry({
        date,
        meal: 'lunch',
        name: 'Día',
        energyKcal: kcal,
        proteinG: null,
        fatG: null,
        carbsTotalG: null,
      }),
    );
    setDayComplete(db, env, date, true);
    if (i % 2 === 0) addWeight(db, env, { date, weightKg: 80 - (drop * i) / 28 });
  }
  return db;
}

describe('adaptiveProposal', () => {
  it('proposes a goal over the observed expenditure, keeping type, rate and macro mode', () => {
    const db = scenario();
    const proposal = adaptiveProposal(proposalInputFrom(db, TODAY, null));
    if (proposal.status !== 'proposal') throw new Error(proposal.status);

    expect(proposal.estimate.newTdee).toBeCloseTo(proposal.estimate.smoothedTdee, 10);
    expect(proposal.built.data).toMatchObject({
      startDate: TODAY,
      goalType: 'maintenance',
      macroMode: 'auto',
      tdeeSource: 'adaptive',
      tdee: proposal.estimate.newTdee,
      targetKcal: proposal.estimate.newTdee,
    });
    expect(proposal.currentTargetKcal).toBe(2400);
  });

  it('waits a week after the current goal started', () => {
    const db = scenario({ goal: { startDate: '2026-10-25' } });
    expect(adaptiveProposal(proposalInputFrom(db, TODAY, null))).toEqual({
      status: 'waiting',
      until: '2026-11-01',
    });
  });

  it('waits a week after a rejection', () => {
    const db = scenario();
    expect(adaptiveProposal(proposalInputFrom(db, TODAY, '2026-10-24'))).toEqual({
      status: 'waiting',
      until: '2026-10-31',
    });
    expect(adaptiveProposal(proposalInputFrom(db, TODAY, '2026-10-22')).status).toBe('proposal');
  });

  it('proposes nothing with fewer data than required', () => {
    const db = createTestUserDb();
    saveOnboarding(db, testEnv(), {
      profile: {
        sex: 'male',
        birthDate: '1990-01-01',
        heightCm: 175,
        bodyFatPct: null,
        activityLevel: 'moderate',
      },
      weight: { date: '2026-10-20', weightKg: 80 },
      goal: goalData(),
    });
    expect(adaptiveProposal(proposalInputFrom(db, TODAY, null))).toMatchObject({
      status: 'insufficient',
      estimate: { reasons: ['few_days', 'few_complete_days', 'few_weighings'] },
    });
  });

  it('says when the rounded target would not change', () => {
    // Eating exactly the expenditure of the goal, with a flat weight.
    const db = scenario({ kcal: 2400, drop: 0 });
    expect(adaptiveProposal(proposalInputFrom(db, TODAY, null)).status).toBe('unchanged');
  });

  it('reads what it needs from user.db', () => {
    const db = scenario();
    const input = proposalInputFrom(db, TODAY, null);
    expect(input.goal).toEqual(getCurrentGoal(db));
    expect(input.profile).toEqual(getProfile(db));
    expect(input.completeDates).toHaveLength(29);
  });
});
