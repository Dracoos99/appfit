import type { FoodRef } from '@/db/diary-repository';
import type { OffProduct } from '@/features/scanner/off-normalize';

/** A row of the search, whatever database it comes from. */
export type SearchItem = FoodRef & {
  name: string;
  brand: string | null;
  groupCode: string | null;
  quality: string | null;
  basis: '100g' | '100ml' | 'entry';
  energyKcal: number | null;
};

export type SearchSection = 'custom' | 'history' | 'catalog' | 'off';

// Same word split as toFtsQuery (src/features/foods/fts-query.ts).
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** Lower case without accents, like the FTS5 tokenizer with remove_diacritics 2 (ñ → n). */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The own foods and the history live in user.db, without an FTS index: this mirrors the
 * index in JavaScript. Every word typed must start a word of one of the fields.
 */
export function matchesQuery(fields: (string | null)[], query: string): boolean {
  const typed = foldText(query).match(WORD) ?? [];
  if (typed.length === 0) return false;
  const words = fields.flatMap((field) => (field ? (foldText(field).match(WORD) ?? []) : []));
  return typed.every((prefix) => words.some((word) => word.startsWith(prefix)));
}

const refKey = (item: FoodRef) => `${item.origin}|${item.foodKey}`;

/**
 * Search order of docs/02 §9: own foods, then the person's recent and frequent foods, then
 * the rest of the catalog, then Open Food Facts. Within a block, the order it arrives in
 * (FTS5 relevance for the catalog and off.db). No food appears twice.
 */
export function combineResults(
  sources: {
    custom: SearchItem[];
    history: SearchItem[];
    catalog: SearchItem[];
    off: SearchItem[];
  },
  query: string,
): { section: SearchSection; items: SearchItem[] }[] {
  // A history food also counts when the index matched it, for example through an alias.
  const indexed = new Set([...sources.catalog, ...sources.off].map(refKey));
  const history = sources.history.filter(
    (item) => indexed.has(refKey(item)) || matchesQuery([item.name, item.brand], query),
  );
  const shown = new Set(history.map(refKey));
  const sections: { section: SearchSection; items: SearchItem[] }[] = [
    {
      section: 'custom',
      items: sources.custom.filter((i) => matchesQuery([i.name, i.brand], query)),
    },
    { section: 'history', items: history },
    { section: 'catalog', items: sources.catalog.filter((i) => !shown.has(refKey(i))) },
    { section: 'off', items: sources.off.filter((i) => !shown.has(refKey(i))) },
  ];
  return sections.filter((section) => section.items.length > 0);
}

/**
 * The Open Food Facts block: off.db (FTS5 relevance), then the products found through the
 * API and kept in off_cache that match the text. A product without a name is only found by
 * its code, as in off.db.
 */
export function cachedProductItems(
  cached: OffProduct[],
  query: string,
  offItems: SearchItem[],
): SearchItem[] {
  const known = new Set(offItems.map((item) => item.foodKey));
  const extra = cached
    .filter(
      (p) => p.name !== null && !known.has(p.barcode) && matchesQuery([p.name, p.brand], query),
    )
    .map((p): SearchItem => ({
      origin: 'off',
      foodKey: p.barcode,
      name: p.name as string,
      brand: p.brand,
      groupCode: null,
      quality: 'label',
      basis: p.basis,
      energyKcal: p.values.energyKcal,
    }));
  return [...offItems, ...extra];
}
