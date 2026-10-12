import { entryFromFood, quickEntry, type FoodSnapshot } from './entry-from-food';

const LOMO: FoodSnapshot = {
  origin: 'catalog',
  foodKey: 'tpca:SS155',
  name: 'Lomo saltado con arroz',
  brand: null,
  groupCode: 'SS',
  quality: 'menu_estimate',
  basis: '100g',
  values: {
    energyKcal: 161,
    proteinG: 8.2,
    fatG: 6.1,
    carbsTotalG: 18.4,
    carbsAvailG: 17.1,
    fiberG: 1.3,
    sugarsG: null,
    satFatG: null,
    sodiumMg: 310,
  },
};

describe('entryFromFood', () => {
  it('copies the identity, the basis and the values of the food', () => {
    expect(entryFromFood(LOMO, { date: '2026-10-11', meal: 'lunch', amount: 350 })).toEqual({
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
      ...LOMO.values,
    });
  });

  it('is a copy: changing the food afterwards does not change the entry', () => {
    const food = { ...LOMO, values: { ...LOMO.values } };
    const entry = entryFromFood(food, { date: '2026-10-11', meal: 'lunch', amount: 350 });

    food.values.energyKcal = 999;
    food.name = 'Corregido';

    expect(entry.energyKcal).toBe(161);
    expect(entry.name).toBe('Lomo saltado con arroz');
  });
});

describe('quickEntry', () => {
  it('has no food and no amount; its values are for the whole entry', () => {
    expect(
      quickEntry({
        date: '2026-10-11',
        meal: 'snacks',
        name: 'Torta de cumpleaños',
        energyKcal: 350,
        proteinG: null,
        fatG: 15,
        carbsTotalG: null,
      }),
    ).toMatchObject({
      origin: 'quick',
      foodKey: null,
      basis: 'entry',
      amount: null,
      energyKcal: 350,
      fatG: 15,
      proteinG: null,
      sodiumMg: null,
    });
  });
});
