import { StyleSheet, View } from 'react-native';

import { fontFamily, space, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  label: string;
  value: string;
  note?: string;
};

/** A figure read as a numeral: label above, figure below, a line on top (Stat guide). */
export function Stat({ label, value, note }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { borderTopColor: colors.divider }]}>
      <AppText variant="caption" tone="muted" style={styles.label}>
        {label}
      </AppText>
      <AppText variant="title" tabular>
        {value}
      </AppText>
      {note ? (
        <AppText variant="caption" tone="muted">
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stat: {
    flexBasis: '40%',
    flexGrow: 1,
    borderTopWidth: 1,
    paddingTop: space[3],
    gap: 2,
  },
  label: {
    fontFamily: fontFamily[500], // stat labels are medium (Stat guide)
  },
});
