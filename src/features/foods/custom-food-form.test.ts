import { customFoodSchema, type CustomFoodForm } from './custom-food-form';

const form = (overrides: Partial<CustomFoodForm>): CustomFoodForm => ({
  name: '',
  brand: '',
  basis: '100g',
  energyKcal: '',
  proteinG: '',
  fatG: '',
  carbsTotalG: '',
  fiberG: '',
  sugarsG: '',
  satFatG: '',
  sodiumMg: '',
  ...overrides,
});

const errorsOf = (input: CustomFoodForm) => {
  const result = customFoodSchema.safeParse(input);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe('customFoodSchema', () => {
  it('saves what the label says and leaves the rest as «sin dato»', () => {
    expect(
      customFoodSchema.parse(
        form({
          name: ' Galletas de avena ',
          brand: 'Casera',
          energyKcal: '452',
          proteinG: '7,5',
          fatG: '18',
          carbsTotalG: '64.2',
          sodiumMg: '310',
        }),
      ),
    ).toEqual({
      name: 'Galletas de avena',
      brand: 'Casera',
      barcode: null,
      basis: '100g',
      energyKcal: 452,
      proteinG: 7.5,
      fatG: 18,
      carbsTotalG: 64.2,
      carbsAvailG: null,
      fiberG: null,
      sugarsG: null,
      satFatG: null,
      sodiumMg: 310,
    });
  });

  it('keeps values per 100 ml without converting them', () => {
    const food = customFoodSchema.parse(
      form({ name: 'Chicha morada', basis: '100ml', energyKcal: '48' }),
    );
    expect(food.basis).toBe('100ml');
    expect(food.energyKcal).toBe(48);
    expect(food.brand).toBeNull();
  });

  it('needs a name', () => {
    expect(errorsOf(form({ name: '  ' }))).toEqual({ name: 'customFood.nameError' });
  });

  it('rejects a value that is not a number', () => {
    expect(errorsOf(form({ name: 'Pan', fatG: '1,2,3' }))).toEqual({
      fatG: 'customFood.numberError',
    });
  });

  it('rejects more than 100 g of a nutrient in 100 g of food', () => {
    expect(errorsOf(form({ name: 'Pan', proteinG: '250' }))).toEqual({
      proteinG: 'customFood.over100Error',
    });
    // 100 ml of a dense liquid can weigh more than 100 g, so no such limit there.
    expect(errorsOf(form({ name: 'Miel', basis: '100ml', carbsTotalG: '115' }))).toEqual({});
  });
});
