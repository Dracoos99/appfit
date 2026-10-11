import type { SQLiteDatabase } from 'expo-sqlite';

import { searchCatalog } from './catalog-repository';

describe('searchCatalog', () => {
  let log: jest.SpyInstance;
  beforeEach(() => {
    log = jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => {
    log.mockRestore();
  });

  const row = {
    source: 'tpca',
    source_id: 'SS155',
    name: 'Lomo saltado con arroz',
    group_code: 'SS',
    basis: '100g',
    energy_kcal: 161,
  };

  it('binds the FTS query as a parameter and maps the rows', async () => {
    const getAllAsync = jest
      .fn()
      .mockResolvedValue([row, { ...row, source_id: 'B1', energy_kcal: null }]);
    const db = { getAllAsync } as unknown as SQLiteDatabase;

    const foods = await searchCatalog(db, '"lomo"*');

    expect(getAllAsync).toHaveBeenCalledWith(expect.stringContaining('MATCH ?'), ['"lomo"*']);
    expect(foods[0]).toEqual({
      key: 'tpca:SS155',
      source: 'tpca',
      sourceId: 'SS155',
      name: 'Lomo saltado con arroz',
      groupCode: 'SS',
      basis: '100g',
      energyKcal: 161,
    });
    expect(foods[1].energyKcal).toBeNull();
  });

  it('logs how long each query took in development', async () => {
    const db = { getAllAsync: jest.fn().mockResolvedValue([row]) } as unknown as SQLiteDatabase;
    const clock = jest.fn().mockReturnValueOnce(1000).mockReturnValueOnce(1012.34);

    await searchCatalog(db, '"lomo"*', clock);

    expect(log).toHaveBeenCalledWith('[search] "lomo"* → 1 resultados en 12.3 ms');
  });
});
