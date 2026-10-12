import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { layout, radius, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

type Props = {
  /** A 20 px icon in colors.text. */
  icon: ReactNode;
  /** What it does, read by the screen reader: the icon has no words of its own. */
  label: string;
  onPress: () => void;
  selected?: boolean;
};

/** A round secondary button with only an icon, at the 48 dp touch size. */
export function IconButton({ icon, label, onPress, selected }: Props) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: colors.dividerStrong },
        pressed && {
          backgroundColor: colors.inkWash,
          transform: reducedMotion ? [] : [{ scale: 0.97 }],
        },
      ]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: layout.tap,
    height: layout.tap,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
