import { create } from 'zustand';

import type { LinkedFood } from './custom-food-form';

/**
 * /link-food returns the chosen catalog food to the form that opened it. expo-router params
 * only go forward, so the choice waits here until the form takes it.
 */
export const useLinkFood = create<{
  picked: LinkedFood | null;
  pick: (food: LinkedFood) => void;
  take: () => LinkedFood | null;
}>((set, get) => ({
  picked: null,
  pick: (food) => set({ picked: food }),
  take: () => {
    const food = get().picked;
    set({ picked: null });
    return food;
  },
}));
