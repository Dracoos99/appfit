import { createTestUserDb, testEnv } from './testing/test-user-db';
import { addWater, dayWater, removeWater } from './water-repository';

describe('water_log', () => {
  it('keeps one row per drink and adds them up per day', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addWater(db, env, '2026-10-12', 250);
    addWater(db, env, '2026-10-12', 500);
    addWater(db, env, '2026-10-11', 250);

    expect(dayWater(db, '2026-10-12')).toBe(750);
    expect(dayWater(db, '2026-10-10')).toBe(0);
  });

  it('«Deshacer» removes the drink softly', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addWater(db, env, '2026-10-12', 250);
    const id = addWater(db, env, '2026-10-12', 500);

    removeWater(db, env, id);
    expect(dayWater(db, '2026-10-12')).toBe(250);
  });
});
