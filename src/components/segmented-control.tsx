import { Pressable, StyleSheet, View } from 'react-native';

import { fontFamily, layout, radius, space, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

import { AppText } from './app-text';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  /** Read by screen readers for the whole group. */
  accessibilityLabel: string;
  /** Two to five exclusive options. */
  options: readonly Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({
  accessibilityLabel,
  options,
  value,
  onChange,
}: Props<T>) {
  const { colors, shadows } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: colors.surface }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.option,
              selected && { backgroundColor: colors.key, boxShadow: shadows.key },
              pressed && {
                backgroundColor: selected ? colors.key : colors.divider,
                transform: reducedMotion ? [] : [{ scale: 0.97 }],
              },
            ]}
          >
            <AppText
              variant={selected ? 'label' : 'footnote'}
              tone={selected ? 'primary' : 'secondary'}
              style={[styles.label, !selected && styles.unselected]}
              tabular
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const TRACK_PADDING = 3; // SegmentedControl guide

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: TRACK_PADDING,
    borderRadius: radius.pill,
  },
  option: {
    flex: 1,
    minHeight: layout.tap - 2 * TRACK_PADDING,
    borderRadius: radius.pill,
    paddingHorizontal: space[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
  unselected: {
    fontFamily: fontFamily[500], // unselected options are medium (fw-medium)
  },
});
