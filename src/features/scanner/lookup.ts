import { offProductDetail, type FoodDetail } from '@/features/foods/food-detail';

import { barcodeCandidates, type BarcodeKind } from './barcode';
import type { OffClient } from './off-api';
import type { OffProduct } from './off-normalize';

// Where a scanned code is looked for, in the order of phase 4 (docs/04): own products,
// catalog products, off.db, the local cache and, last, the Open Food Facts API. The
// local sources work without a connection; a failing API never blocks the result.

/** A "not found" from the API is asked again only after this many days (F4-3). */
export const NOT_FOUND_RETRY_DAYS = 7;

export type CacheEntry =
  { status: 'found'; product: OffProduct } | { status: 'not_found'; fetchedAt: string };

export type LookupSources = {
  /** Each local source receives every form of the code (barcodeCandidates). */
  custom(codes: string[]): Promise<FoodDetail | null>;
  catalog(codes: string[]): Promise<FoodDetail | null>;
  offDb(codes: string[]): Promise<FoodDetail | null>;
  cache(codes: string[]): Promise<CacheEntry | null>;
  api: OffClient;
  saveCache(
    code: string,
    entry: { status: 'found'; product: OffProduct } | { status: 'not_found' },
  ): Promise<void>;
  now(): Date;
};

export type LookupResult =
  | {
      status: 'found';
      food: FoodDetail;
      source: 'custom' | 'catalog' | 'off_db' | 'off_cache' | 'api';
    }
  /** `barcode` is the code as read, to write it in the form of a new product. */
  | { status: 'not_found' | 'offline' | 'rate_limited' | 'server'; barcode: string };

/** Open Food Facts keeps 8 or 13 digits; a UPC-E is stored in its expanded form. */
function apiCode(candidates: string[], kind: BarcodeKind): string {
  if (kind === 'upc_e') return candidates[candidates.length - 1];
  return candidates.find((code) => code.length === 13 || code.length === 8) ?? candidates[0];
}

function isRecent(fetchedAt: string, now: Date): boolean {
  return now.getTime() - new Date(fetchedAt).getTime() < NOT_FOUND_RETRY_DAYS * 86_400_000;
}

export async function lookupBarcode(
  code: string,
  kind: BarcodeKind,
  sources: LookupSources,
): Promise<LookupResult> {
  const candidates = barcodeCandidates(code, kind);
  const local = [
    ['custom', sources.custom],
    ['catalog', sources.catalog],
    ['off_db', sources.offDb],
  ] as const;
  for (const [source, find] of local) {
    const food = await find(candidates);
    if (food !== null) return { status: 'found', food, source };
  }

  const cached = await sources.cache(candidates);
  if (cached?.status === 'found') {
    return { status: 'found', food: offProductDetail(cached.product), source: 'off_cache' };
  }
  if (cached?.status === 'not_found' && isRecent(cached.fetchedAt, sources.now())) {
    return { status: 'not_found', barcode: code };
  }

  const asked = apiCode(candidates, kind);
  const result = await sources.api.fetchProduct(asked);
  switch (result.status) {
    case 'found':
      await sources.saveCache(asked, { status: 'found', product: result.product });
      return { status: 'found', food: offProductDetail(result.product), source: 'api' };
    case 'not_found':
    case 'invalid':
      await sources.saveCache(asked, { status: 'not_found' });
      return { status: 'not_found', barcode: code };
    default:
      return { status: result.status, barcode: code };
  }
}
