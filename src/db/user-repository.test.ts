import { DEFAULT_REMINDERS } from '@/features/settings/reminders';

import { createTestUserDb, testEnv } from './testing/test-user-db';
import {
  addGoal,
  addWeight,
  getCurrentGoal,
  getLatestWeight,
  getProfile,
  getSetting,
  listGoals,
  listWeights,
  removeGoal,
  removeWeight,
  restoreWeight,
  saveOnboarding,
  setSetting,
  updateProfile,
  type GoalData,
  type ProfileData,
} from './user-repository';

const PROFILE: ProfileData = {
  sex: 'female',
  birthDate: '1996-03-14',
  heightCm: 165,
  bodyFatPct: null,
  activityLevel: 'moderate',
};

function goalData(overrides: Partial<GoalData> = {}): GoalData {
  return {
    startDate: '2026-10-11',
    goalType: 'deficit',
    ratePct: 0.5,
    targetKcal: 1800,
    macroMode: 'auto',
    proteinG: 130,
    fatG: 50,
    carbsG: 200,
    fiberG: 25.2,
    proteinGPerKg: 2,
    proteinPct: null,
    fatPct: null,
    carbsPct: null,
    inputSex: 'female',
    inputAge: 30,
    inputWeightKg: 65,
    inputHeightCm: 165,
    inputBodyFatPct: null,
    inputActivityLevel: 'moderate',
    formula: 'mifflin_st_jeor',
    bmr: 1400,
    tdee: 2170,
    requestedAdjustment: 357.5,
    adjustments: '[]',
    notes: '[]',
    actualRateKgPerWeek: -0.33,
    ...overrides,
  };
}

describe('user.db repository', () => {
  it('starts empty', () => {
    const db = createTestUserDb();

    expect(getProfile(db)).toBeUndefined();
    expect(getCurrentGoal(db)).toBeUndefined();
    expect(getLatestWeight(db)).toBeUndefined();
  });

  it('onboarding saves the profile, the first weight and the first goal', () => {
    const db = createTestUserDb();

    saveOnboarding(db, testEnv(), {
      profile: PROFILE,
      weight: { date: '2026-10-11', weightKg: 65 },
      goal: goalData(),
    });

    expect(getProfile(db)).toMatchObject(PROFILE);
    expect(getLatestWeight(db)).toMatchObject({ date: '2026-10-11', weightKg: 65 });
    expect(getCurrentGoal(db)).toMatchObject({ goalType: 'deficit', targetKcal: 1800 });
  });

  it('every row gets a UUID and UTC timestamps, and is not deleted', () => {
    const db = createTestUserDb();
    saveOnboarding(db, testEnv(), {
      profile: PROFILE,
      weight: { date: '2026-10-11', weightKg: 65 },
      goal: goalData(),
    });

    for (const row of [getProfile(db), getLatestWeight(db), getCurrentGoal(db)]) {
      expect(row?.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(row?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      expect(row?.updatedAt).toBe(row?.createdAt);
      expect(row?.deletedAt).toBeNull();
    }
  });

  it('changing the goal adds a row to the history without deleting the previous one', () => {
    const db = createTestUserDb();
    const env = testEnv();
    saveOnboarding(db, env, {
      profile: PROFILE,
      weight: { date: '2026-10-11', weightKg: 65 },
      goal: goalData(),
    });
    const first = getCurrentGoal(db);

    addGoal(db, env, goalData({ goalType: 'maintenance', ratePct: null, targetKcal: 2170 }));

    const history = listGoals(db);
    expect(history).toHaveLength(2);
    expect(history[0]).toMatchObject({ goalType: 'maintenance', targetKcal: 2170 });
    expect(history[1]).toEqual(first);
    expect(getCurrentGoal(db)?.goalType).toBe('maintenance');
  });

  it('the current goal is the newest even when two are saved in the same instant', () => {
    const db = createTestUserDb();
    const frozen = { now: () => new Date(Date.UTC(2026, 9, 11)), newId: testEnv().newId };
    addGoal(db, frozen, goalData({ targetKcal: 1800 }));
    addGoal(db, frozen, goalData({ targetKcal: 1900 }));

    expect(getCurrentGoal(db)?.targetKcal).toBe(1900);
  });

  it('updates the profile and its updated_at, keeping created_at', () => {
    const db = createTestUserDb();
    const env = testEnv();
    saveOnboarding(db, env, {
      profile: PROFILE,
      weight: { date: '2026-10-11', weightKg: 65 },
      goal: goalData(),
    });
    const before = getProfile(db);

    updateProfile(db, env, { ...PROFILE, heightCm: 166, activityLevel: 'light' });

    const after = getProfile(db);
    expect(after).toMatchObject({ heightCm: 166, activityLevel: 'light', id: before?.id });
    expect(after?.createdAt).toBe(before?.createdAt);
    expect((after?.updatedAt ?? '') > (before?.updatedAt ?? '')).toBe(true);
  });

  it('the latest weight is the one of the most recent day', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addWeight(db, env, { date: '2026-10-12', weightKg: 64.6 });
    addWeight(db, env, { date: '2026-10-10', weightKg: 65.4 });

    expect(getLatestWeight(db)).toMatchObject({ date: '2026-10-12', weightKg: 64.6 });
  });

  it('settings fall back to their default and keep one row per key', () => {
    const db = createTestUserDb();
    const env = testEnv();

    expect(getSetting(db, 'appearance')).toBe('automatic');
    expect(getSetting(db, 'water_goal_ml')).toBe(2000);

    setSetting(db, env, 'appearance', 'dark');
    setSetting(db, env, 'appearance', 'light');

    expect(getSetting(db, 'appearance')).toBe('light');
  });
});

describe('weights', () => {
  it('removes a weighing softly and brings it back («Deshacer»)', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const first = addWeight(db, env, { date: '2026-10-10', weightKg: 65.4 });
    const second = addWeight(db, env, { date: '2026-10-12', weightKg: 64.6 });

    removeWeight(db, env, second);
    expect(getLatestWeight(db)?.id).toBe(first);
    expect(listWeights(db).map((w) => w.weightKg)).toEqual([65.4]);

    restoreWeight(db, env, second);
    expect(listWeights(db).map((w) => w.weightKg)).toEqual([64.6, 65.4]);
  });

  it('never removes the only weighing left: the profile and the goal need a weight', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const first = addWeight(db, env, { date: '2026-10-10', weightKg: 65.4 });
    const second = addWeight(db, env, { date: '2026-10-12', weightKg: 64.6 });

    expect(removeWeight(db, env, second)).toBe(true);
    expect(removeWeight(db, env, first)).toBe(false);
    expect(getLatestWeight(db)?.id).toBe(first);
  });

  it('lists the weighings newest first, the last of a day first', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addWeight(db, env, { date: '2026-10-12', weightKg: 64.6 });
    addWeight(db, env, { date: '2026-10-11', weightKg: 65 });
    addWeight(db, env, { date: '2026-10-12', weightKg: 64.2 });
    expect(listWeights(db).map((w) => w.weightKg)).toEqual([64.2, 64.6, 65]);
  });
});

describe('reminders setting', () => {
  it('starts with every reminder off and keeps what is saved', () => {
    const db = createTestUserDb();
    expect(getSetting(db, 'reminders')).toEqual(DEFAULT_REMINDERS);
    const changed = { ...DEFAULT_REMINDERS, lunch: { on: true, time: '12:45' } };
    setSetting(db, testEnv(), 'reminders', changed);
    expect(getSetting(db, 'reminders')).toEqual(changed);
  });
});

describe('removing a goal', () => {
  it('brings back the previous goal as the current one («Deshacer»)', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addGoal(db, env, goalData({ targetKcal: 1800 }));
    const id = addGoal(db, env, goalData({ targetKcal: 1950 }));
    expect(getCurrentGoal(db)?.targetKcal).toBe(1950);

    removeGoal(db, env, id);
    expect(getCurrentGoal(db)?.targetKcal).toBe(1800);
    expect(listGoals(db)).toHaveLength(1);
  });
});
