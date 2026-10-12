import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  /** A 24 px icon, drawn inside a 52 px circle. */
  icon: ReactNode;
  title: string;
  /** What is going on and what to do next. */
  text: string;
  /** The next step, when there is one. */
  action?: ReactNode;
};

/** What shows when there is nothing yet: never an empty space without words. */
export function EmptyState({ icon, title, text, action }: Props) {
  const { colors, shadows } = useTheme();
  return (
    <View
      style={[
        styles.empty,
        { backgroundColor: colors.sheet, borderColor: colors.edge, boxShadow: shadows[1] },
      ]}
    >
      <View style={[styles.circle, { backgroundColor: colors.surface }]}>{icon}</View>
      <AppText variant="headline" style={styles.center}>
        {title}
      </AppText>
      <AppText variant="footnote" tone="muted" style={styles.center}>
        {text}
      </AppText>
      {action}
    </View>
  );
}

const CIRCLE = 52; // EmptyState guide

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    gap: space[2],
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: space[8],
    paddingHorizontal: space[6],
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[1],
  },
  center: {
    textAlign: 'center',
  },
});
