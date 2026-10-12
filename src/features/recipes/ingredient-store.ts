import { create } from 'zustand';

import type { FoodDetail } from '@/features/foods/food-detail';

/** /ingredient returns the chosen food to the recipe screen (params only go forward). */
export const useIngredientPick = create<{
  picked: FoodDetail | null;
  pick: (food: FoodDetail) => void;
  take: () => FoodDetail | null;
}>((set, get) => ({
  picked: null,
  pick: (food) => set({ picked: food }),
  take: () => {
    const food = get().picked;
    set({ picked: null });
    return food;
  },
}));
