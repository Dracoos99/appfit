import { useColorScheme } from 'react-native';

import { colors, shadows } from './tokens.generated';

export { duration, fontFamily, fontSize, layout, radius, space, text } from './tokens.generated';

export type ThemeName = 'light' | 'dark';
export type ThemeColors = { [Key in keyof typeof colors.light]: string };
export type ThemeShadows = { [Key in keyof typeof shadows.light]: string };
export type Theme = { name: ThemeName; colors: ThemeColors; shadows: ThemeShadows };

const THEMES: Record<ThemeName, Theme> = {
  light: { name: 'light', colors: colors.light, shadows: shadows.light },
  dark: { name: 'dark', colors: colors.dark, shadows: shadows.dark },
};

/**
 * Tokens of the current theme. The appearance preference (settings) is applied with
 * Appearance.setColorScheme, so this follows it as well as the phone's setting.
 */
export function useTheme(): Theme {
  return THEMES[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
