import type { Origin } from '@/db/diary-repository';

import type { FoodDetail } from './food-detail';

const QUALITY_KEYS = {
  table: 'food.quality_table',
  menu_estimate: 'food.quality_menu_estimate',
  recipe: 'food.quality_recipe',
  label: 'food.quality_label',
} as const;

/**
 * The confidence label of a food or an entry (docs/02 §2): its quality in the catalog,
 * otherwise where it comes from. A fact, not a state, so the tag is neutral.
 */
export function confidenceKey(food: { origin: Origin; quality: string | null }) {
  switch (food.origin) {
    case 'off':
      return 'food.source_off';
    case 'custom':
      return 'food.source_custom';
    case 'recipe':
      return 'food.source_recipe';
    case 'quick':
      return 'diary.quickEntry';
    case 'catalog':
      return food.quality !== null && food.quality in QUALITY_KEYS
        ? QUALITY_KEYS[food.quality as keyof typeof QUALITY_KEYS]
        : null;
  }
}

/** A group S dish whose energy maximum is more than twice its minimum (docs/02 §2). */
export function isHighVariability(min: number | null, max: number | null): boolean {
  return min !== null && max !== null && max > 2 * min;
}

/**
 * What the TPCA footnote marks mean (docs/02 §2): in the foods, a value the INS imputed
 * from another table; in group S, a laboratory analysis.
 */
export function provenanceNote(
  food: Pick<FoodDetail, 'groupCode' | 'provenance'>,
): { kind: 'imputed'; origin: string } | { kind: 'lab' } | null {
  const origin = food.provenance?.origin;
  if (origin === undefined) return null;
  return food.groupCode?.startsWith('S') ? { kind: 'lab' } : { kind: 'imputed', origin };
}

/** The nutrients completed from USDA (phase 6), in the order of the nutrient table. */
export function usdaCompleted(
  provenance: FoodDetail['provenance'],
): ('sugarsG' | 'satFatG' | 'fiberG')[] {
  const completed = provenance?.completed ?? {};
  const keys = { sugars_g: 'sugarsG', sat_fat_g: 'satFatG', fiber_g: 'fiberG' } as const;
  return (['fiber_g', 'sugars_g', 'sat_fat_g'] as const)
    .filter((column) => column in completed)
    .map((column) => keys[column]);
}
