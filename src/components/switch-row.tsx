import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { layout, space, useTheme } from '@/theme';

import { AppText } from './app-text';

type Props = {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

/** A switch with its words: the whole row is the touch target. */
export function SwitchRow({ label, hint, value, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <View style={styles.texts}>
        <AppText variant="label">{label}</AppText>
        {hint ? (
          <AppText variant="footnote" tone="muted">
            {hint}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.fieldBorder, true: colors.accentFill }}
        thumbColor={colors.sheet}
        importantForAccessibility="no"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: layout.tap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
