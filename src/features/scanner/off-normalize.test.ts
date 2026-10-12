import { normalizeOffProduct, type OffApiProduct } from './off-normalize';

// Mirror of data-pipeline/tests/test_normalize_off.py, over the shape of the API v3
// response instead of the Parquet extract.
const product = (overrides: Partial<OffApiProduct> = {}): OffApiProduct => ({
  product_name: 'Galleta de soda',
  product_name_es: undefined,
  lang: 'es',
  brands: 'Marca X',
  nutrition_data_per: '100g',
  product_quantity_unit: 'g',
  categories_tags: undefined,
  nutriments: {
    'energy-kcal_100g': 440,
    proteins_100g: 9,
    fat_100g: 15,
    carbohydrates_100g: 68,
    fiber_100g: 2.5,
    sugars_100g: 4,
    'saturated-fat_100g': 6,
    sodium_100g: 0.4,
  },
  ...overrides,
});

const normalized = (overrides: Partial<OffApiProduct> = {}, code = '7751271011003') => {
  const result = normalizeOffProduct(code, product(overrides));
  if (!result.ok) throw new Error(`excluded: ${result.reason}`);
  return result.product;
};

describe('normalizeOffProduct', () => {
  it('maps the fields of a product', () => {
    expect(normalized()).toEqual({
      barcode: '7751271011003',
      name: 'Galleta de soda',
      brand: 'Marca X',
      basis: '100g',
      needsPreparation: false,
      values: {
        energyKcal: 440,
        proteinG: 9,
        fatG: 15,
        carbsTotalG: 68,
        carbsAvailG: null,
        fiberG: 2.5,
        sugarsG: 4,
        satFatG: 6,
        sodiumMg: 400,
      },
    });
  });

  it('converts sodium from grams to milligrams, without float noise', () => {
    const p = product();
    expect(
      normalized({ nutriments: { ...p.nutriments, sodium_100g: 0.123 } }).values.sodiumMg,
    ).toBe(123);
  });

  it('takes energy only from energy-kcal and sodium only from sodium', () => {
    const values = normalized({
      nutriments: { 'energy-kj_100g': 1840, energy_100g: 1840, salt_100g: 1 },
    }).values;
    expect(values.energyKcal).toBeNull();
    expect(values.sodiumMg).toBeNull();
  });

  it('leaves missing values missing, and accepts numbers sent as text', () => {
    const values = normalized({ nutriments: { proteins_100g: '7.5', fat_100g: '' } }).values;
    expect(values.proteinG).toBe(7.5);
    expect(values.fatG).toBeNull();
    expect(values.carbsTotalG).toBeNull();
  });

  it.each([
    [{ product_name_es: 'Galleta', product_name: 'Soda crackers' }, 'Galleta'],
    [{ product_name_es: '  ', product_name: 'Galleta main' }, 'Galleta main'],
    [{ product_name_es: undefined, product_name: ' ' }, null],
    [{ product_name_es: null, product_name: null }, null],
  ])('prefers the Spanish name, then the main one (%o)', (names, expected) => {
    expect(normalized(names).name).toBe(expected);
  });

  it.each([
    ['100g', 'g', undefined, '100g'],
    ['100ml', undefined, undefined, '100ml'],
    ['serving', 'ml', undefined, '100ml'],
    [undefined, undefined, undefined, '100g'],
    [undefined, undefined, ['en:beverages', 'en:sodas'], '100ml'],
    ['100g', undefined, ['en:beverages'], '100ml'],
    [undefined, 'g', ['en:beverages', 'en:drinkable-yogurts'], '100g'],
    [undefined, undefined, ['en:beverages', 'en:instant-beverages'], '100g'],
  ])('basis: per %s, unit %s, categories %o → %s', (per, unit, categories, expected) => {
    expect(
      normalized({
        nutrition_data_per: per,
        product_quantity_unit: unit,
        categories_tags: categories,
      }).basis,
    ).toBe(expected);
  });

  it.each([
    [['en:beverages', 'en:instant-beverages'], true],
    [['en:dried-products-to-be-rehydrated', 'en:instant-noodles'], true],
    [['en:syrups'], true],
    [['en:cocoa-and-chocolate-powders'], true],
    [['en:beverages', 'en:sodas'], false],
    [undefined, false],
  ])('marks products to prepare (%o → %s)', (categories, expected) => {
    expect(normalized({ categories_tags: categories }).needsPreparation).toBe(expected);
  });

  it.each(['12345678', '012345678905', '7751271011003'])('accepts the GTIN %s', (code) => {
    expect(normalized({}, code).barcode).toBe(code);
  });

  it.each(['12345678901234', 'abc', '1234'])('excludes the code %s, not a GTIN', (code) => {
    const result = normalizeOffProduct(code, product());
    expect(result).toEqual({ ok: false, reason: expect.stringContaining('GTIN') });
  });

  it.each([
    { fat_100g: 120 },
    { 'energy-kcal_100g': 1050 },
    { proteins_100g: -1 },
    { sodium_100g: 101 },
  ])('excludes impossible values (%o)', (nutriments) => {
    expect(normalizeOffProduct('7751271011003', product({ nutriments })).ok).toBe(false);
  });

  it('keeps an oil label slightly above 900 kcal', () => {
    expect(
      normalized({ nutriments: { 'energy-kcal_100g': 929, fat_100g: 100 } }).values.energyKcal,
    ).toBe(929);
  });

  it('keeps an empty brand as null', () => {
    expect(normalized({ brands: ' ' }).brand).toBeNull();
  });
});
