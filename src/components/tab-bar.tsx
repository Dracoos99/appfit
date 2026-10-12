import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, radius, space, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

import { AppText } from './app-text';

export type TabItem = {
  key: string;
  label: string;
  icon: (color: string) => ReactNode;
  selected: boolean;
  onPress: () => void;
};

/**
 * The phone navigation of docs/estilos (TabBar guide): a dark pill floating over the
 * content. Android gets the solid version (color-chrome), the safe option of the guide.
 */
export function TabBar({ items }: { items: TabItem[] }) {
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          bottom: insets.bottom + MARGIN,
          backgroundColor: colors.chrome,
          borderColor: colors.chromeLine,
          boxShadow: shadows[3],
        },
      ]}
    >
      {items.map((item) => {
        const color = item.selected ? colors.onDark : colors.onDarkMuted;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: item.selected }}
            accessibilityLabel={item.label}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.link,
              item.selected && { backgroundColor: colors.chromeRaised },
              pressed && { transform: reducedMotion ? [] : [{ scale: 0.97 }] },
            ]}
          >
            {item.icon(color)}
            <AppText
              variant="caption"
              style={[styles.label, { color }, item.selected && styles.selected]}
            >
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

// TabBar guide: 12 px from the edges, 6 px padding, 52 px links.
const MARGIN = 12;
const PADDING = 6;
const LINK_HEIGHT = 52;

/** Bottom space a screen leaves so its last content is not under the bar. */
export const TAB_BAR_SPACE = LINK_HEIGHT + 2 * PADDING + MARGIN + space[2];

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: MARGIN,
    right: MARGIN,
    flexDirection: 'row',
    padding: PADDING,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  link: {
    flex: 1,
    height: LINK_HEIGHT,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    fontFamily: fontFamily[500],
  },
  selected: {
    fontFamily: fontFamily[600],
  },
});
