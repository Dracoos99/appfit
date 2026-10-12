import { AMOUNT_SHORTCUTS, initialAmount } from './portion';

describe('initialAmount', () => {
  it('starts from the last amount used of the food', () => {
    expect(initialAmount({ lastAmount: 280, defaultServingGrams: 150 })).toBe(280);
  });

  it('then from the default serving, then from 100', () => {
    expect(initialAmount({ lastAmount: null, defaultServingGrams: 150 })).toBe(150);
    expect(initialAmount({ lastAmount: null, defaultServingGrams: null })).toBe(100);
  });
});

it('offers 50, 100, 150 and 200 as shortcuts', () => {
  expect(AMOUNT_SHORTCUTS).toEqual([50, 100, 150, 200]);
});
