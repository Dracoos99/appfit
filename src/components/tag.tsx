import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { fontFamily, radius, space, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  /** One or two words. */
  label: string;
  /** neutral: a fact; outline: not a judgment (old data, already handled); the rest, states. */
  tone?: 'neutral' | 'outline' | 'green' | 'amber' | 'red';
  /** A 14 px icon before the word; a state always brings one (Tag guide). */
  icon?: ReactNode;
};

export function Tag({ label, tone = 'neutral', icon }: Props) {
  const { colors } = useTheme();
  const look = {
    neutral: { background: colors.surface, border: colors.surface, text: colors.textSecondary },
    outline: {
      background: 'transparent',
      border: colors.dividerStrong,
      text: colors.textSecondary,
    },
    green: {
      background: colors.statusGreenBg,
      border: colors.statusGreenBg,
      text: colors.statusGreen,
    },
    amber: {
      background: colors.statusAmberBg,
      border: colors.statusAmberBg,
      text: colors.statusAmber,
    },
    red: { background: colors.statusRedBg, border: colors.statusRedBg, text: colors.statusRed },
  }[tone];

  return (
    <View
      style={[
        styles.tag,
        icon ? styles.withIcon : null,
        { backgroundColor: look.background, borderColor: look.border },
      ]}
    >
      {icon}
      <AppText variant="caption" style={[styles.label, { color: look.text }]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 2,
    paddingHorizontal: 10,
  },
  withIcon: {
    paddingLeft: space[2],
  },
  label: {
    fontFamily: fontFamily[600],
  },
});
