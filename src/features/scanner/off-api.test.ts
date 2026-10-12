import { createOffClient, offProductUrl } from './off-api';
import { createRateLimiter } from './rate-limit';

// Example address: the owner's e-mail goes only in the app's real User-Agent (F4-2).
const USER_AGENT = 'AppFit/test (prueba@example.com)';
const CODE = '7751271011003';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const found = {
  code: CODE,
  status: 'success',
  result: { id: 'product_found' },
  product: {
    product_name: 'Galleta de soda',
    brands: 'Marca X',
    product_quantity_unit: 'g',
    nutriments: { 'energy-kcal_100g': 440, sodium_100g: 0.4 },
  },
};

function client(fetchImpl: jest.Mock, limiter = createRateLimiter({ max: 15, windowMs: 60_000 })) {
  return createOffClient({ fetch: fetchImpl, userAgent: USER_AGENT, limiter, timeoutMs: 50 });
}

describe('offProductUrl', () => {
  it('asks the v3 API for the fields the app uses only', () => {
    expect(offProductUrl(CODE)).toBe(
      'https://world.openfoodfacts.org/api/v3/product/7751271011003.json?fields=product_name,product_name_es,lang,brands,nutrition_data_per,product_quantity_unit,categories_tags,nutriments',
    );
  });
});

describe('createOffClient', () => {
  it('sends its own User-Agent and returns the normalized product', async () => {
    const fetchMock = jest.fn(() => json(200, found));
    const result = await client(fetchMock).fetchProduct(CODE);

    expect(fetchMock).toHaveBeenCalledWith(
      offProductUrl(CODE),
      expect.objectContaining({ headers: { 'User-Agent': USER_AGENT } }),
    );
    expect(result).toMatchObject({
      status: 'found',
      product: { barcode: CODE, name: 'Galleta de soda', values: { sodiumMg: 400 } },
    });
  });

  it('reads a 404 as not found', async () => {
    const fetchMock = jest.fn(() =>
      json(404, { status: 'failure', result: { id: 'product_not_found' } }),
    );
    expect(await client(fetchMock).fetchProduct(CODE)).toEqual({ status: 'not_found' });
  });

  it('reads a product with impossible values as invalid', async () => {
    const fetchMock = jest.fn(() =>
      json(200, { ...found, product: { nutriments: { fat_100g: 120 } } }),
    );
    expect(await client(fetchMock).fetchProduct(CODE)).toEqual({
      status: 'invalid',
      reason: expect.stringContaining('fatG'),
    });
  });

  it('reads a 503 or a 429 as the limit of Open Food Facts', async () => {
    expect(await client(jest.fn(() => json(503, {}))).fetchProduct(CODE)).toEqual({
      status: 'rate_limited',
    });
    expect(await client(jest.fn(() => json(429, {}))).fetchProduct(CODE)).toEqual({
      status: 'rate_limited',
    });
  });

  it('does not call when its own limit is used up', async () => {
    const fetchMock = jest.fn(() => json(200, found));
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000, now: () => 0 });
    const offClient = client(fetchMock, limiter);

    await offClient.fetchProduct(CODE);
    expect(await offClient.fetchProduct(CODE)).toEqual({ status: 'rate_limited' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reads a network error as offline', async () => {
    const fetchMock = jest.fn(() => Promise.reject(new TypeError('Network request failed')));
    expect(await client(fetchMock).fetchProduct(CODE)).toEqual({ status: 'offline' });
  });

  it('gives up after the timeout and reads it as offline', async () => {
    const fetchMock = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('Aborted')));
        }),
    );
    expect(await client(fetchMock).fetchProduct(CODE)).toEqual({ status: 'offline' });
  });

  it('reads other errors and broken answers as a server problem', async () => {
    expect(await client(jest.fn(() => json(500, {}))).fetchProduct(CODE)).toEqual({
      status: 'server',
    });
    const broken = jest.fn(() => Promise.resolve(new Response('<html>', { status: 200 })));
    expect(await client(broken).fetchProduct(CODE)).toEqual({ status: 'server' });
    expect(
      await client(jest.fn(() => json(200, { status: 'success' }))).fetchProduct(CODE),
    ).toEqual({ status: 'server' });
  });
});
