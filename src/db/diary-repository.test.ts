import {
  addEntry,
  copyDay,
  copyMeal,
  createCustomFood,
  dayEntries,
  entriesBetween,
  completeDatesBetween,
  allEntries,
  findCustomFoodByBarcode,
  foodHistory,
  getCustomFood,
  getEntry,
  isDayComplete,
  isFavorite,
  lastAmount,
  listCustomFoods,
  recentDaysWithEntries,
  removeEntry,
  restoreEntry,
  setDayComplete,
  setFavorite,
  updateEntry,
  type DiaryEntryData,
} from './diary-repository';
import { createTestUserDb, testEnv } from './testing/test-user-db';

function entry(overrides: Partial<DiaryEntryData> = {}): DiaryEntryData {
  return {
    date: '2026-10-11',
    meal: 'lunch',
    origin: 'catalog',
    foodKey: 'tpca:SS155',
    name: 'Lomo saltado con arroz',
    brand: null,
    groupCode: 'SS',
    quality: 'menu_estimate',
    basis: '100g',
    amount: 350,
    energyKcal: 161,
    proteinG: 8.2,
    fatG: 6.1,
    carbsTotalG: 18.4,
    carbsAvailG: 17.1,
    fiberG: 1.3,
    sugarsG: null,
    satFatG: null,
    sodiumMg: 310,
    ...overrides,
  };
}

describe('diary entries', () => {
  it('lists the entries of a day in the order they were logged', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addEntry(db, env, entry({ name: 'Primero' }));
    addEntry(db, env, entry({ name: 'Otro día', date: '2026-10-10' }));
    addEntry(db, env, entry({ name: 'Segundo', meal: 'dinner' }));

    expect(dayEntries(db, '2026-10-11').map((e) => e.name)).toEqual(['Primero', 'Segundo']);
  });

  it('keeps the copied values exactly as given', () => {
    const db = createTestUserDb();
    const id = addEntry(db, testEnv(), entry());

    expect(getEntry(db, id)).toMatchObject({
      energyKcal: 161,
      sugarsG: null,
      amount: 350,
      basis: '100g',
    });
  });

  it('removing is a soft delete that can be undone', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const id = addEntry(db, env, entry());

    removeEntry(db, env, id);
    expect(dayEntries(db, '2026-10-11')).toEqual([]);
    expect(getEntry(db, id)?.deletedAt).not.toBeNull();

    restoreEntry(db, env, id);
    expect(dayEntries(db, '2026-10-11').map((e) => e.id)).toEqual([id]);
  });

  it('updates the amount and the meal, and its updated_at', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const id = addEntry(db, env, entry());
    const before = getEntry(db, id);

    updateEntry(db, env, id, { amount: 200, meal: 'dinner' });

    const after = getEntry(db, id);
    expect(after).toMatchObject({ amount: 200, meal: 'dinner', energyKcal: 161 });
    expect((after?.updatedAt ?? '') > (before?.updatedAt ?? '')).toBe(true);
  });

  it('copies one meal to another day with new ids, leaving the source intact', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addEntry(db, env, entry({ date: '2026-10-10', meal: 'lunch', name: 'Arroz' }));
    addEntry(db, env, entry({ date: '2026-10-10', meal: 'lunch', name: 'Ensalada' }));
    addEntry(db, env, entry({ date: '2026-10-10', meal: 'dinner', name: 'Sopa' }));

    const copied = copyMeal(db, env, {
      fromDate: '2026-10-10',
      fromMeal: 'lunch',
      toDate: '2026-10-11',
      toMeal: 'lunch',
    });

    const today = dayEntries(db, '2026-10-11');
    expect(copied).toHaveLength(2);
    expect(today.map((e) => e.name)).toEqual(['Arroz', 'Ensalada']);
    expect(today.every((e) => e.date === '2026-10-11' && e.meal === 'lunch')).toBe(true);
    expect(dayEntries(db, '2026-10-10')).toHaveLength(3);
    expect(new Set([...today, ...dayEntries(db, '2026-10-10')].map((e) => e.id)).size).toBe(5);
  });

  it('copies a whole day keeping each meal', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addEntry(db, env, entry({ date: '2026-10-10', meal: 'breakfast', name: 'Pan' }));
    addEntry(db, env, entry({ date: '2026-10-10', meal: 'dinner', name: 'Sopa' }));

    expect(copyDay(db, env, '2026-10-10', '2026-10-11')).toHaveLength(2);
    expect(dayEntries(db, '2026-10-11').map((e) => [e.meal, e.name])).toEqual([
      ['breakfast', 'Pan'],
      ['dinner', 'Sopa'],
    ]);
  });

  it('lists recent days with entries, newest first, without the current one', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addEntry(db, env, entry({ date: '2026-10-08' }));
    addEntry(db, env, entry({ date: '2026-10-10' }));
    addEntry(db, env, entry({ date: '2026-10-11' }));
    const removed = addEntry(db, env, entry({ date: '2026-10-09' }));
    removeEntry(db, env, removed);

    expect(recentDaysWithEntries(db, { except: '2026-10-11', limit: 7 })).toEqual([
      '2026-10-10',
      '2026-10-08',
    ]);
  });
});

describe('food history', () => {
  it('recent foods: newest first, once each, without quick entries', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addEntry(db, env, entry({ foodKey: 'tpca:A1', name: 'Kiwicha' }));
    addEntry(db, env, entry({ foodKey: 'tpca:SS155', name: 'Lomo saltado' }));
    addEntry(
      db,
      env,
      entry({ origin: 'quick', foodKey: null, basis: 'entry', amount: null, name: 'Postre' }),
    );
    addEntry(db, env, entry({ foodKey: 'tpca:A1', name: 'Kiwicha', amount: 40 }));

    const { recent } = foodHistory(db, { limit: 10 });
    expect(recent.map((f) => f.foodKey)).toEqual(['tpca:A1', 'tpca:SS155']);
    expect(recent[0].amount).toBe(40);
  });

  it('frequent foods: most used first, ties by the most recent', () => {
    const db = createTestUserDb();
    const env = testEnv();
    for (const key of ['tpca:A1', 'tpca:B1', 'tpca:B1', 'tpca:C1', 'tpca:A1', 'tpca:B1']) {
      addEntry(db, env, entry({ foodKey: key }));
    }

    expect(foodHistory(db, { limit: 10 }).frequent.map((f) => [f.foodKey, f.uses])).toEqual([
      ['tpca:B1', 3],
      ['tpca:A1', 2],
      ['tpca:C1', 1],
    ]);
  });

  it('remembers the last amount used of a food', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addEntry(db, env, entry({ amount: 350 }));
    addEntry(db, env, entry({ amount: 280 }));

    expect(lastAmount(db, { origin: 'catalog', foodKey: 'tpca:SS155' })).toBe(280);
    expect(lastAmount(db, { origin: 'catalog', foodKey: 'tpca:A1' })).toBeNull();
  });
});

describe('day status', () => {
  it('marks and unmarks a day as complete', () => {
    const db = createTestUserDb();
    const env = testEnv();

    expect(isDayComplete(db, '2026-10-11')).toBe(false);
    setDayComplete(db, env, '2026-10-11', true);
    expect(isDayComplete(db, '2026-10-11')).toBe(true);
    setDayComplete(db, env, '2026-10-11', false);
    expect(isDayComplete(db, '2026-10-11')).toBe(false);
  });
});

describe('favorites', () => {
  it('can be added, removed and added again', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const ref = { origin: 'catalog' as const, foodKey: 'tpca:C55' };

    setFavorite(db, env, ref, true);
    expect(isFavorite(db, ref)).toBe(true);
    setFavorite(db, env, ref, false);
    expect(isFavorite(db, ref)).toBe(false);
    setFavorite(db, env, ref, true);
    expect(isFavorite(db, ref)).toBe(true);
  });
});

describe('custom foods', () => {
  it('creates and reads an own food, with missing values as NULL', () => {
    const db = createTestUserDb();
    const id = createCustomFood(db, testEnv(), {
      name: 'Pan de mi panadería',
      brand: null,
      barcode: null,
      basis: '100g',
      energyKcal: 270,
      proteinG: 9,
      fatG: null,
      carbsTotalG: 55,
      carbsAvailG: null,
      fiberG: null,
      sugarsG: null,
      satFatG: null,
      sodiumMg: null,
    });

    expect(getCustomFood(db, id)).toMatchObject({
      name: 'Pan de mi panadería',
      fatG: null,
      energyKcal: 270,
    });
    expect(listCustomFoods(db).map((f) => f.id)).toEqual([id]);
  });
});

describe('own products by barcode', () => {
  const food = {
    name: 'Galletas',
    brand: null,
    barcode: '036000291452',
    basis: '100g' as const,
    servingAmount: 30,
    linkedOrigin: null,
    linkedFoodKey: null,
    energyKcal: 450,
    proteinG: null,
    fatG: null,
    carbsTotalG: null,
    carbsAvailG: null,
    fiberG: null,
    sugarsG: null,
    satFatG: null,
    sodiumMg: null,
  };

  it('finds an own product under any form of its code', () => {
    const db = createTestUserDb();
    const env = testEnv();
    const id = createCustomFood(db, env, food);

    expect(findCustomFoodByBarcode(db, ['0036000291452', '036000291452'])?.id).toBe(id);
    expect(findCustomFoodByBarcode(db, ['7750182002363'])).toBeUndefined();
    expect(findCustomFoodByBarcode(db, [])).toBeUndefined();
    expect(getCustomFood(db, id)?.servingAmount).toBe(30);
  });

  it('keeps the link of a product without a nutrition label', () => {
    const db = createTestUserDb();
    const id = createCustomFood(db, testEnv(), {
      ...food,
      barcode: null,
      energyKcal: null,
      linkedOrigin: 'catalog',
      linkedFoodKey: 'tpca:A12',
    });

    expect(getCustomFood(db, id)).toMatchObject({
      linkedOrigin: 'catalog',
      linkedFoodKey: 'tpca:A12',
      energyKcal: null,
    });
  });
});

describe('ranges for Progress and the CSV', () => {
  it('reads the entries of a range of days, without the deleted ones', () => {
    const db = createTestUserDb();
    const env = testEnv();
    addEntry(db, env, entry({ date: '2026-10-05', name: 'Fuera' }));
    addEntry(db, env, entry({ date: '2026-10-06', name: 'Lunes' }));
    addEntry(db, env, entry({ date: '2026-10-12', name: 'Domingo' }));
    removeEntry(db, env, addEntry(db, env, entry({ date: '2026-10-08', name: 'Borrado' })));
    addEntry(db, env, entry({ date: '2026-10-13', name: 'Fuera' }));

    expect(entriesBetween(db, '2026-10-06', '2026-10-12').map((e) => e.name)).toEqual([
      'Lunes',
      'Domingo',
    ]);
    expect(allEntries(db)).toHaveLength(4);
  });

  it('reads the days marked complete in a range', () => {
    const db = createTestUserDb();
    const env = testEnv();
    setDayComplete(db, env, '2026-10-01', true);
    setDayComplete(db, env, '2026-10-10', true);
    setDayComplete(db, env, '2026-10-11', true);
    setDayComplete(db, env, '2026-10-11', false);

    expect(completeDatesBetween(db, '2026-10-05', '2026-10-12')).toEqual(['2026-10-10']);
  });
});
