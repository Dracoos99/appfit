import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';

import { findProductByBarcode, getProduct, searchProducts } from './off-repository';

describe('off.db repository (bundled file)', () => {
  const raw = copyOfBundledDb('off.db');
  const db = asyncSqlite(raw);
  const sample = raw
    .prepare(
      'SELECT barcode, name, energy_kcal FROM products WHERE name IS NOT NULL AND energy_kcal IS NOT NULL AND length(name) > 4 LIMIT 1',
    )
    .get() as { barcode: string; name: string; energy_kcal: number };

  it('finds a product by a word of its name', async () => {
    const word = sample.name.split(/\s+/)[0].replace(/[^\p{L}\p{N}]/gu, '');
    const found = await searchProducts(db, `"${word}"*`);

    expect(found.some((item) => item.foodKey === sample.barcode)).toBe(true);
    expect(found.every((item) => item.origin === 'off' && item.quality === 'label')).toBe(true);
  });

  it('reads a product by its barcode', async () => {
    const product = await getProduct(db, sample.barcode);

    expect(product).toMatchObject({
      origin: 'off',
      foodKey: sample.barcode,
      source: 'off',
      name: sample.name,
    });
    expect(product?.values.energyKcal).toBe(sample.energy_kcal);
  });

  it('reads whether a product is a beverage and whether it is sold to be prepared', async () => {
    // A soda known only by its category, now per 100 ml (docs/02 §4).
    expect((await getProduct(db, '7750236000246'))?.basis).toBe('100ml');
    // Instant noodles: their warnings would apply to the prepared dish.
    expect((await getProduct(db, '0041789002984'))?.needsPreparation).toBe(true);
    expect((await getProduct(db, sample.barcode))?.needsPreparation).toBe(false);
  });

  it('returns null for an unknown barcode', async () => {
    expect(await getProduct(db, '0000000000000')).toBeNull();
  });
});

describe('findProductByBarcode', () => {
  const db = asyncSqlite(copyOfBundledDb('off.db'));

  it('finds a product under any form of its code, in the order given', async () => {
    // off.db keeps a UPC-A with its leading zero, as Open Food Facts does.
    expect((await findProductByBarcode(db, ['041789002984', '0041789002984']))?.foodKey).toBe(
      '0041789002984',
    );
    expect(await findProductByBarcode(db, ['0000000000000'])).toBeNull();
    expect(await findProductByBarcode(db, [])).toBeNull();
  });
});
