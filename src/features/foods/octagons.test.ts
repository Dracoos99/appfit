import { octagons, type OctagonInput } from './octagons';

const food = (
  basis: '100g' | '100ml',
  values: Partial<OctagonInput['values']>,
  needsPreparation = false,
): OctagonInput => ({
  basis,
  needsPreparation,
  values: { sodiumMg: null, sugarsG: null, satFatG: null, ...values },
});

describe('octagons', () => {
  it.each([
    // nutrient, basis, just below, at the threshold
    ['sodium', '100g', { sodiumMg: 399.9 }, { sodiumMg: 400 }, { sodiumMg: 400.1 }],
    ['sodium', '100ml', { sodiumMg: 99.9 }, { sodiumMg: 100 }, { sodiumMg: 100.1 }],
    ['sugars', '100g', { sugarsG: 9.99 }, { sugarsG: 10 }, { sugarsG: 10.01 }],
    ['sugars', '100ml', { sugarsG: 4.99 }, { sugarsG: 5 }, { sugarsG: 5.01 }],
    ['satFat', '100g', { satFatG: 3.99 }, { satFatG: 4 }, { satFatG: 4.01 }],
    ['satFat', '100ml', { satFatG: 2.99 }, { satFatG: 3 }, { satFatG: 3.01 }],
  ] as const)(
    '%s per %s: below is ok, at and above are high',
    (nutrient, basis, below, at, above) => {
      expect(octagons(food(basis, below))[nutrient]).toBe('ok');
      expect(octagons(food(basis, at))[nutrient]).toBe('high');
      expect(octagons(food(basis, above))[nutrient]).toBe('high');
    },
  );

  it('uses the beverage thresholds only for values per 100 ml', () => {
    // 6 g of sugar: high in a drink, fine in a solid.
    expect(octagons(food('100ml', { sugarsG: 6 })).sugars).toBe('high');
    expect(octagons(food('100g', { sugarsG: 6 })).sugars).toBe('ok');
  });

  it('says a missing value is unknown, never ok', () => {
    expect(octagons(food('100g', { sodiumMg: 120 }))).toEqual({
      sodium: 'ok',
      sugars: 'unknown',
      satFat: 'unknown',
    });
  });

  it('does not evaluate a product sold to be prepared', () => {
    expect(octagons(food('100g', { sugarsG: 80, sodiumMg: 5 }, true))).toEqual({
      sodium: 'not_applicable',
      sugars: 'not_applicable',
      satFat: 'not_applicable',
    });
  });
});
