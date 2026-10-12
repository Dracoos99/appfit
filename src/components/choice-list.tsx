import { Pressable, StyleSheet, View } from 'react-native';

import { layout, radius, space, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

import { AppText } from './app-text';

type Choice<T extends string> = { value: T; title: string; description?: string };

type Props<T extends string> = {
  accessibilityLabel: string;
  choices: readonly Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
};

/** Radio rows: one choice among several that need a line of explanation each. */
export function ChoiceList<T extends string>({
  accessibilityLabel,
  choices,
  value,
  onChange,
}: Props<T>) {
  const { colors, shadows } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.list}
    >
      {choices.map((choice) => {
        const selected = choice.value === value;
        return (
          <Pressable
            key={choice.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(choice.value)}
            style={({ pressed }) => [
              styles.row,
              {
                backgroundColor: selected ? colors.accentSoft : colors.sheet,
                borderColor: selected ? colors.accent : colors.edge,
                boxShadow: shadows[1],
              },
              pressed && { transform: reducedMotion ? [] : [{ scale: 0.98 }] },
            ]}
          >
            <View
              style={[styles.radio, { borderColor: selected ? colors.accent : colors.fieldBorder }]}
            >
              {selected ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
            </View>
            <View style={styles.texts}>
              <AppText variant="label">{choice.title}</AppText>
              {choice.description ? (
                <AppText variant="footnote" tone="muted">
                  {choice.description}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// Field guide: radio of 22 px with a 10 px dot.
const RADIO = 22;
const DOT = 10;

const styles = StyleSheet.create({
  list: {
    gap: space[2],
  },
  row: {
    minHeight: layout.tap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderRadius: radius.md,
    borderWidth: 1,
  },
  radio: {
    width: RADIO,
    height: RADIO,
    borderRadius: RADIO / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
