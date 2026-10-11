import type { SQLiteDatabase } from 'expo-sqlite';

import { searchDemoFoods } from './search-demo-repository';

describe('searchDemoFoods', () => {
  it('binds the FTS query as a parameter and maps the rows', async () => {
    const getAllAsync = jest
      .fn()
      .mockResolvedValue([{ id: 1, name: 'Ají amarillo', group_name: 'Verduras' }]);
    const db = { getAllAsync } as unknown as SQLiteDatabase;

    const foods = await searchDemoFoods(db, '"aji"*');

    expect(getAllAsync).toHaveBeenCalledWith(expect.stringContaining('MATCH ?'), ['"aji"*']);
    expect(foods).toEqual([{ id: 1, name: 'Ají amarillo', groupName: 'Verduras' }]);
  });
});
