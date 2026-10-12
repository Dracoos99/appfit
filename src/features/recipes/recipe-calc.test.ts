import { NUTRIENT_KEYS, type NutritionValues } from '@/features/diary/nutrition';

import {
  estimateCookedGrams,
  recipeCookedEstimate,
  recipeServingGrams,
  recipeValues,
} from './recipe-calc';

const values = (overrides: Partial<NutritionValues>): NutritionValues => ({
  ...(Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, 0])) as NutritionValues),
  ...overrides,
});

// Rice and chicken with values per 100 g as in a table.
const RICE = {
  basis: '100g' as const,
  values: values({ energyKcal: 358, proteinG: 7.8, fatG: 0.7, fiberG: 1.2 }),
};
const CHICKEN = {
  basis: '100g' as const,
  values: values({ energyKcal: 120, proteinG: 21, fatG: 3.5, fiberG: 0 }),
};
const BROTH = {
  basis: '100ml' as const,
  values: values({ energyKcal: 10, proteinG: 1, fatG: 0.2, fiberG: 0 }),
};

describe('recipeValues', () => {
  it('matches the manual calculation of its ingredients, per 100 g of the cooked dish', () => {
    const result = recipeValues(
      [
        { amount: 400, food: RICE },
        { amount: 600, food: CHICKEN },
        { amount: 500, food: BROTH }, // ml of a food per 100 ml
      ],
      1800,
    );
    // Manual: energy 4 × 358 + 6 × 120 + 5 × 10 = 2,202 kcal in 1,800 g → 122.33 per 100 g.
    expect(result.energyKcal).toBeCloseTo((4 * 358 + 6 * 120 + 5 * 10) / 18, 10);
    // Protein 4 × 7.8 + 6 × 21 + 5 × 1 = 162.2 g → 9.011 per 100 g.
    expect(result.proteinG).toBeCloseTo(162.2 / 18, 10);
    expect(result.fatG).toBeCloseTo((4 * 0.7 + 6 * 3.5 + 5 * 0.2) / 18, 10);
  });

  it('says «sin dato» for a nutrient that an ingredient lacks, never adding it as 0', () => {
    const noFiber = { basis: '100g' as const, values: values({ energyKcal: 50, fiberG: null }) };
    const result = recipeValues(
      [
        { amount: 400, food: RICE },
        { amount: 100, food: noFiber },
      ],
      500,
    );
    expect(result.fiberG).toBeNull();
    expect(result.energyKcal).toBeCloseTo((4 * 358 + 50) / 5, 10);
  });

  it('says «sin dato» for everything when an ingredient is no longer there', () => {
    const result = recipeValues(
      [
        { amount: 400, food: RICE },
        { amount: 100, food: null },
      ],
      500,
    );
    expect(Object.values(result).every((v) => v === null)).toBe(true);
  });

  it('has no values without ingredients or without a final weight', () => {
    expect(Object.values(recipeValues([], 500)).every((v) => v === null)).toBe(true);
    expect(
      Object.values(recipeValues([{ amount: 400, food: RICE }], 0)).every((v) => v === null),
    ).toBe(true);
  });
});

describe('recipeServingGrams', () => {
  it('splits the cooked weight into servings', () => {
    expect(recipeServingGrams({ finalCookedGrams: 1800, servings: 4 })).toBe(450);
    expect(recipeServingGrams({ finalCookedGrams: 1000, servings: 3 })).toBeCloseTo(333.333, 3);
  });
});

// Factors here are made-up test inputs, not TAFERA values: raw grams = cooked grams × factor.
describe('estimateCookedGrams', () => {
  it('divides each raw amount by its cooked-to-raw factor, and adds the rest unchanged', () => {
    const result = estimateCookedGrams([
      { amount: 400, basis: '100g', factor: 0.4 }, // 400 g raw → 1000 g cooked
      { amount: 600, basis: '100g', factor: 1.5 }, // 600 g raw → 400 g cooked
      { amount: 30, basis: '100g', factor: null }, // oil: no factor
      { amount: 5, basis: '100g', factor: null }, // salt: no factor
    ]);
    expect(result).toEqual({ grams: 1435, unchanged: [2, 3] });
  });

  it('keeps decimals; rounding is for display', () => {
    expect(estimateCookedGrams([{ amount: 100, basis: '100g', factor: 3 }])).toEqual({
      grams: 100 / 3,
      unchanged: [],
    });
  });

  it('does not estimate with an ingredient in ml, because that needs a density (F3-1)', () => {
    expect(
      estimateCookedGrams([
        { amount: 400, basis: '100g', factor: 0.4 },
        { amount: 200, basis: '100ml', factor: null },
      ]),
    ).toBeNull();
  });

  it('does not estimate without ingredients, or with an amount or factor that is not positive', () => {
    expect(estimateCookedGrams([])).toBeNull();
    expect(estimateCookedGrams([{ amount: 0, basis: '100g', factor: null }])).toBeNull();
    expect(estimateCookedGrams([{ amount: 100, basis: '100g', factor: 0 }])).toBeNull();
  });
});

describe('recipeCookedEstimate', () => {
  const g = { basis: '100g' as const };

  it('waits for every amount and for ingredients still in their database', () => {
    expect(recipeCookedEstimate([])).toEqual({ kind: 'pending' });
    expect(recipeCookedEstimate([{ amount: null, food: g, factor: null }])).toEqual({
      kind: 'pending',
    });
    expect(recipeCookedEstimate([{ amount: 100, food: null, factor: null }])).toEqual({
      kind: 'pending',
    });
  });

  it('says why there is no estimate with an ingredient in ml', () => {
    expect(
      recipeCookedEstimate([
        { amount: 100, food: g, factor: 0.5 },
        { amount: 200, food: { basis: '100ml' }, factor: null },
      ]),
    ).toEqual({ kind: 'ml' });
  });

  it('estimates from the chosen factors', () => {
    expect(
      recipeCookedEstimate([
        { amount: 100, food: g, factor: 0.5 },
        { amount: 10, food: g, factor: null },
      ]),
    ).toEqual({ kind: 'estimated', grams: 210, unchanged: [1] });
  });
});
