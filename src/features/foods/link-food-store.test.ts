import { useLinkFood } from './link-food-store';

describe('useLinkFood', () => {
  it('hands the chosen food back to the form once', () => {
    const food = {
      origin: 'catalog' as const,
      foodKey: 'tpca:A12',
      name: 'Cebada',
      basis: '100g' as const,
    };
    useLinkFood.getState().pick(food);

    expect(useLinkFood.getState().take()).toEqual(food);
    expect(useLinkFood.getState().take()).toBeNull();
  });
});
