import { customFoodSchema, perServingTo100, type CustomFoodForm } from './custom-food-form';

const form = (overrides: Partial<CustomFoodForm>): CustomFoodForm => ({
  name: '',
  brand: '',
  barcode: '',
  per: '100g',
  servingUnit: 'g',
  servingAmount: '',
  noLabel: false,
  linked: null,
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

const schema = customFoodSchema();

const errorsOf = (input: CustomFoodForm, taken: string[] = []) => {
  const result = customFoodSchema((code) => taken.includes(code)).safeParse(input);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

const SEMITA = {
  origin: 'catalog' as const,
  foodKey: 'tpca:A12',
  name: 'Pan semita',
  basis: '100g' as const,
};

describe('perServingTo100', () => {
  it('turns a value per serving into a value per 100', () => {
    expect(perServingTo100(12, 30)).toBeCloseTo(40, 10);
    expect(perServingTo100(0, 30)).toBe(0);
    expect(perServingTo100(140, 355)).toBeCloseTo(39.4366197, 6);
  });
});

describe('customFoodSchema', () => {
  it('saves what the label says and leaves the rest as «sin dato»', () => {
    expect(
      schema.parse(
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
      servingAmount: null,
      linkedOrigin: null,
      linkedFoodKey: null,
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
    const food = schema.parse(form({ name: 'Chicha morada', per: '100ml', energyKcal: '48' }));
    expect(food.basis).toBe('100ml');
    expect(food.energyKcal).toBe(48);
    expect(food.brand).toBeNull();
  });

  it('converts values per serving to values per 100 and keeps the serving', () => {
    const food = schema.parse(
      form({
        name: 'Galleta',
        per: 'serving',
        servingUnit: 'g',
        servingAmount: '30',
        energyKcal: '150',
        proteinG: '2,4',
        sodiumMg: '',
      }),
    );
    expect(food.basis).toBe('100g');
    expect(food.servingAmount).toBe(30);
    expect(food.energyKcal).toBeCloseTo(500, 10);
    expect(food.proteinG).toBeCloseTo(8, 10);
    expect(food.sodiumMg).toBeNull();
  });

  it('reads a serving in milliliters as a beverage', () => {
    const food = schema.parse(
      form({
        name: 'Gaseosa',
        per: 'serving',
        servingUnit: 'ml',
        servingAmount: '500',
        sugarsG: '53',
      }),
    );
    expect(food.basis).toBe('100ml');
    expect(food.sugarsG).toBeCloseTo(10.6, 10);
  });

  it('keeps the label serving as a shortcut when the values are per 100', () => {
    expect(
      schema.parse(form({ name: 'Yogur', per: '100g', servingAmount: '180' })).servingAmount,
    ).toBe(180);
  });

  it('needs the size of the serving when the values are per serving', () => {
    expect(errorsOf(form({ name: 'Galleta', per: 'serving' }))).toEqual({
      servingAmount: 'customFood.servingError',
    });
    expect(errorsOf(form({ name: 'Galleta', per: 'serving', servingAmount: '0' }))).toEqual({
      servingAmount: 'customFood.servingError',
    });
    expect(errorsOf(form({ name: 'Galleta', servingAmount: 'mucho' }))).toEqual({
      servingAmount: 'customFood.servingError',
    });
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
    expect(errorsOf(form({ name: 'Miel', per: '100ml', carbsTotalG: '115' }))).toEqual({});
    // Per serving, the limit applies once converted: 40 g of protein in 30 g of food.
    expect(
      errorsOf(form({ name: 'Proteína', per: 'serving', servingAmount: '30', proteinG: '40' })),
    ).toEqual({ proteinG: 'customFood.over100Error' });
  });

  it('accepts a valid barcode, cleaned of spaces', () => {
    expect(schema.parse(form({ name: 'Galleta', barcode: ' 775 0182 002363 ' })).barcode).toBe(
      '7750182002363',
    );
  });

  it('accepts a UPC-E and keeps a GTIN-14 with a leading zero as its 13 digits', () => {
    expect(schema.parse(form({ name: 'Chicle', barcode: '04252614' })).barcode).toBe('04252614');
    expect(schema.parse(form({ name: 'Galleta', barcode: '00036000291452' })).barcode).toBe(
      '0036000291452',
    );
  });

  it('rejects a barcode with a wrong check digit or length', () => {
    expect(errorsOf(form({ name: 'Galleta', barcode: '7750182002364' }))).toEqual({
      barcode: 'customFood.barcodeError',
    });
    expect(errorsOf(form({ name: 'Galleta', barcode: '12345' }))).toEqual({
      barcode: 'customFood.barcodeError',
    });
  });

  it('rejects a barcode that another own product already has', () => {
    expect(
      errorsOf(form({ name: 'Galleta', barcode: '7750182002363' }), ['7750182002363']),
    ).toEqual({
      barcode: 'customFood.barcodeTakenError',
    });
  });

  it('links a product without a nutrition label to a generic food', () => {
    expect(
      schema.parse(
        form({ name: 'Pan de la panadería', noLabel: true, linked: SEMITA, energyKcal: '999' }),
      ),
    ).toEqual({
      name: 'Pan de la panadería',
      brand: null,
      barcode: null,
      basis: '100g',
      servingAmount: null,
      linkedOrigin: 'catalog',
      linkedFoodKey: 'tpca:A12',
      // The values come from the linked food; nothing typed is kept.
      energyKcal: null,
      proteinG: null,
      fatG: null,
      carbsTotalG: null,
      carbsAvailG: null,
      fiberG: null,
      sugarsG: null,
      satFatG: null,
      sodiumMg: null,
    });
  });

  it('needs the linked food when the package has no label', () => {
    expect(errorsOf(form({ name: 'Pan', noLabel: true }))).toEqual({
      linked: 'customFood.linkError',
    });
    // Without a label, the values and the serving are not checked.
    expect(
      errorsOf(form({ name: 'Pan', noLabel: true, linked: SEMITA, fatG: 'x', servingAmount: '0' })),
    ).toEqual({});
  });
});
