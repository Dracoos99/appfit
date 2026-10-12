import { entryValues, sumValues, type ValuedEntry } from './nutrition';

const EMPTY = {
  energyKcal: null,
  proteinG: null,
  fatG: null,
  carbsTotalG: null,
  carbsAvailG: null,
  fiberG: null,
  sugarsG: null,
  satFatG: null,
  sodiumMg: null,
};

function grams(amount: number, values: Partial<ValuedEntry>): ValuedEntry {
  return { ...EMPTY, basis: '100g', amount, ...values };
}

describe('entryValues', () => {
  it('scales the copied values by the amount', () => {
    const values = entryValues(grams(350, { energyKcal: 161, proteinG: 8.2, sodiumMg: null }));
    expect(values.energyKcal).toBeCloseTo(563.5, 9);
    expect(values.proteinG).toBeCloseTo(28.7, 9);
    expect(values.sodiumMg).toBeNull(); // missing stays missing
  });

  it('uses milliliters for a per-100 ml food without converting', () => {
    const drink: ValuedEntry = { ...EMPTY, basis: '100ml', amount: 500, energyKcal: 42 };
    expect(entryValues(drink).energyKcal).toBeCloseTo(210, 9);
  });

  it('takes a quick entry as it is', () => {
    const quick: ValuedEntry = {
      ...EMPTY,
      basis: 'entry',
      amount: null,
      energyKcal: 250,
      proteinG: 4,
    };
    expect(entryValues(quick)).toMatchObject({ energyKcal: 250, proteinG: 4, fatG: null });
  });
});

describe('sumValues', () => {
  // docs/04 phase 3: totals match the manual sum of a ten-entry day.
  const day: ValuedEntry[] = [
    grams(60, { energyKcal: 351, proteinG: 12.8, fatG: 6.6, carbsTotalG: 69.1, fiberG: 9.3 }), // 210.6 kcal
    grams(150, { energyKcal: 115, proteinG: 2.4, fatG: 0.1, carbsTotalG: 25.2, fiberG: null }), // 172.5
    grams(350, { energyKcal: 161, proteinG: 8.2, fatG: 6.1, carbsTotalG: 18.4, fiberG: 1.3 }), // 563.5
    grams(120, { energyKcal: 75, proteinG: 1.2, fatG: 0.1, carbsTotalG: 21.6, fiberG: 2.2 }), // 90
    grams(200, { energyKcal: 87, proteinG: 2.1, fatG: 0.1, carbsTotalG: 22.3, fiberG: 2.4 }), // 174
    grams(30, { energyKcal: 160, proteinG: 2.0, fatG: 15.4, carbsTotalG: 8.5, fiberG: 6.7 }), // 48
    { ...EMPTY, basis: '100ml', amount: 250, energyKcal: 42, carbsTotalG: 10.6 }, // 105
    { ...EMPTY, basis: 'entry', amount: null, energyKcal: 300, proteinG: 5 }, // quick: 300
    grams(100, { energyKcal: 52, proteinG: 0.3, fatG: 0.2, carbsTotalG: 13.8, fiberG: 2.4 }), // 52
    grams(50, { energyKcal: 389, proteinG: 16.9, fatG: 6.9, carbsTotalG: 66.3, fiberG: 10.6 }), // 194.5
  ];

  it('adds the energy of every entry', () => {
    const total = sumValues(day).energyKcal;
    // 210.6 + 172.5 + 563.5 + 90 + 174 + 48 + 105 + 300 + 52 + 194.5
    expect(total.value).toBeCloseTo(1910.1, 9);
    expect(total.partial).toBe(false);
  });

  it('marks a total as partial when an entry has no value, never adding it as zero', () => {
    const fiber = sumValues(day).fiberG;
    // 5.58 + 4.55 + 2.64 + 4.8 + 2.01 + 2.4 + 5.3 (entries 2, 7 and 8 have no fiber)
    expect(fiber.value).toBeCloseTo(27.28, 9);
    expect(fiber.partial).toBe(true);
  });

  it('protein includes the quick entry', () => {
    const protein = sumValues(day).proteinG;
    // 7.68 + 3.6 + 28.7 + 1.44 + 4.2 + 0.6 + 5 + 0.3 + 8.45 (the drink has none)
    expect(protein.value).toBeCloseTo(59.97, 9);
    expect(protein.partial).toBe(true);
  });

  it('a nutrient that no entry has is "sin dato", not zero', () => {
    expect(sumValues(day).sugarsG).toEqual({ value: null, partial: false });
  });

  it('an empty day adds up to zero', () => {
    expect(sumValues([]).energyKcal).toEqual({ value: 0, partial: false });
  });
});
