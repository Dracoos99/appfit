// Group codes in catalog.db: the letter of a TPCA food code (A12 → A) and the
// prefix of a group S dish (SE25 → SE). Their labels live in es-PE.json.
export const FOOD_GROUP_CODES = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'Q', 'T', 'U',
  'SE', 'SS', 'SR', 'SB', 'SP',
] as const; // prettier-ignore

export type FoodGroupCode = (typeof FOOD_GROUP_CODES)[number];

export function isFoodGroupCode(code: string | null): code is FoodGroupCode {
  return (FOOD_GROUP_CODES as readonly (string | null)[]).includes(code);
}
