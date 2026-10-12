import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { AppText } from './app-text';
import { AlertOctagonIcon, AlertTriangleIcon, CheckCircleIcon, InfoIcon } from './icons';

type Props = {
  tone?: 'info' | 'ok' | 'warn' | 'error';
  /** Only the beginning goes in bold, e.g. «Objetivo ajustado:». */
  title?: string;
  children: string;
};

/** A message inside the page, always with its icon and its words, never color alone. */
export function Callout({ tone = 'info', title, children }: Props) {
  const { colors } = useTheme();
  const look = {
    info: { background: colors.surface, color: colors.textSecondary, Icon: InfoIcon },
    ok: { background: colors.statusGreenBg, color: colors.statusGreen, Icon: CheckCircleIcon },
    warn: { background: colors.statusAmberBg, color: colors.statusAmber, Icon: AlertTriangleIcon },
    error: { background: colors.statusRedBg, color: colors.statusRed, Icon: AlertOctagonIcon },
  }[tone];

  return (
    <View style={[styles.callout, { backgroundColor: look.background }]}>
      <View style={styles.icon}>
        <look.Icon color={look.color} />
      </View>
      <AppText variant="footnote" style={styles.text}>
        {title ? <AppText variant="label">{title} </AppText> : null}
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  callout: {
    flexDirection: 'row',
    gap: space[2],
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    borderRadius: radius.md,
  },
  icon: {
    paddingTop: 2,
  },
  text: {
    flex: 1,
  },
});
