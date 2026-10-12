import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';

import { getProduct, searchProducts } from './off-repository';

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

  it('returns null for an unknown barcode', async () => {
    expect(await getProduct(db, '0000000000000')).toBeNull();
  });
});
