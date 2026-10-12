import { Appearance } from 'react-native';
import { create } from 'zustand';

import type { Appearance as AppearancePreference } from '@/db/user-repository';

type AppearanceState = {
  preference: AppearancePreference;
  setPreference: (preference: AppearancePreference) => void;
};

/**
 * "Automática" follows the phone; "Clara" and "Oscura" override it for the whole app,
 * native controls included. The value is saved in settings by whoever calls setPreference.
 */
export const useAppearance = create<AppearanceState>((set) => ({
  preference: 'automatic',
  setPreference: (preference) => {
    Appearance.setColorScheme(preference === 'automatic' ? 'unspecified' : preference);
    set({ preference });
  },
}));
