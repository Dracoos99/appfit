import { backupFileName, csvFileName, parseWaterGoal, WATER_GOAL_RANGE_ML } from './data-names';

describe('file names', () => {
  it('names the files with the local day', () => {
    expect(backupFileName('2026-10-12')).toBe('appfit-respaldo-2026-10-12.json');
    expect(csvFileName('2026-10-12')).toBe('appfit-diario-2026-10-12.csv');
  });
});

describe('parseWaterGoal', () => {
  it('reads milliliters within a sensible range', () => {
    expect(parseWaterGoal('2500')).toBe(2500);
    expect(parseWaterGoal(' 1800 ')).toBe(1800);
    expect(parseWaterGoal(String(WATER_GOAL_RANGE_ML.min))).toBe(WATER_GOAL_RANGE_ML.min);
    expect(parseWaterGoal('100')).toBeNull();
    expect(parseWaterGoal('9000')).toBeNull();
    expect(parseWaterGoal('dos litros')).toBeNull();
    expect(parseWaterGoal('')).toBeNull();
  });
});
