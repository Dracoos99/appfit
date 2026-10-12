import {
  normalizeOffProduct,
  OFF_API_FIELDS,
  type OffApiProduct,
  type OffProduct,
} from './off-normalize';

// Reads one product from the Open Food Facts API (decision F4-3). v3 is fixed because v3.5
// changes `nutriments` to a format still in development. The API allows 15 product reads
// per minute; going over gets a 503 and can get the IP banned, so the app keeps its own
// limit too.

export type OffFetchResult =
  | { status: 'found'; product: OffProduct }
  | { status: 'not_found' }
  /** The product exists but has an impossible value (docs/02 §4): treated as not found. */
  | { status: 'invalid'; reason: string }
  /** No connection, or no answer within the timeout. */
  | { status: 'offline' }
  | { status: 'rate_limited' }
  | { status: 'server' };

export type OffClient = { fetchProduct(code: string): Promise<OffFetchResult> };

type Fetch = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<Response>;

export function offProductUrl(code: string): string {
  return `https://world.openfoodfacts.org/api/v3/product/${code}.json?fields=${OFF_API_FIELDS.join(',')}`;
}

export function createOffClient(options: {
  fetch: Fetch;
  /** "AppFit/<version> (e-mail)", the format Open Food Facts asks for. */
  userAgent: string;
  limiter: { tryTake(): boolean };
  timeoutMs?: number;
}): OffClient {
  const timeoutMs = options.timeoutMs ?? 8000;

  return {
    async fetchProduct(code) {
      if (!options.limiter.tryTake()) return { status: 'rate_limited' };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let response: Response;
      try {
        response = await options.fetch(offProductUrl(code), {
          headers: { 'User-Agent': options.userAgent },
          signal: controller.signal,
        });
      } catch {
        return { status: 'offline' };
      } finally {
        clearTimeout(timer);
      }

      if (response.status === 404) return { status: 'not_found' };
      if (response.status === 503 || response.status === 429) return { status: 'rate_limited' };
      if (!response.ok) return { status: 'server' };

      let body: { product?: OffApiProduct };
      try {
        body = await response.json();
      } catch {
        return { status: 'server' };
      }
      if (body.product === undefined || body.product === null) return { status: 'server' };

      const normalized = normalizeOffProduct(code, body.product);
      return normalized.ok
        ? { status: 'found', product: normalized.product }
        : { status: 'invalid', reason: normalized.reason };
    },
  };
}
