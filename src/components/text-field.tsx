import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { layout, radius, space, text, useTheme } from '@/theme';

import { AppText } from './app-text';
import { AlertOctagonIcon } from './icons';

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Unit shown inside the field, e.g. "kg". */
  unit?: string;
  hint?: string;
  /** Error under the field, with its icon on the first line; red also in focus. */
  error?: string;
};

export function TextField({ label, unit, hint, error, onFocus, onBlur, ...input }: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.statusRed : focused ? colors.accent : colors.fieldBorder;

  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View
        style={[
          styles.box,
          { borderColor, backgroundColor: colors.sheet },
          focused && { boxShadow: `0 0 0 4px ${error ? colors.statusRedBg : colors.accentWash}` },
        ]}
      >
        <TextInput
          {...input}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, { color: colors.text }]}
        />
        {unit ? (
          <AppText variant="body" tone="muted" tabular>
            {unit}
          </AppText>
        ) : null}
      </View>
      {error ? (
        <View style={styles.error}>
          <View style={styles.errorIcon}>
            <AlertOctagonIcon color={colors.statusRed} />
          </View>
          <AppText variant="footnote" tone="red" style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : hint ? (
        <AppText variant="footnote" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: space[1],
    flex: 1,
  },
  box: {
    minHeight: layout.tap,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  input: {
    ...text.body,
    flex: 1,
    paddingVertical: space[2],
    fontVariant: ['tabular-nums'],
  },
  error: {
    flexDirection: 'row',
    gap: space[1],
  },
  errorIcon: {
    paddingTop: 2,
  },
  errorText: {
    flex: 1,
  },
});
