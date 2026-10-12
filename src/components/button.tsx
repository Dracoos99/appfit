import { Pressable, StyleSheet, View } from 'react-native';

import { layout, radius, space, text, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

import { AppText } from './app-text';

type Props = {
  /** A verb that says what it does: «Guardar objetivo», not «Aceptar». */
  label: string;
  onPress: () => void;
  /**
   * One filled action per view (primary); the rest secondary or ghost. Destructive actions
   * are `danger` (outlined) and, on their confirmation, `dangerSolid` (Button guide).
   */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid';
  disabled?: boolean;
  /** Shown next to a disabled button: a flat button never stands alone without its reason. */
  disabledReason?: string;
  /** When the words need their context for a screen reader («Quitar» in a list). */
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  disabledReason,
  accessibilityLabel,
}: Props) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();

  const base = disabled
    ? { backgroundColor: colors.surface, borderColor: colors.surface, color: colors.textMuted }
    : variant === 'primary'
      ? {
          backgroundColor: colors.accentFill,
          borderColor: colors.accentFill,
          color: colors.onAccent,
        }
      : variant === 'secondary'
        ? { backgroundColor: 'transparent', borderColor: colors.dividerStrong, color: colors.text }
        : variant === 'danger'
          ? {
              backgroundColor: 'transparent',
              borderColor: colors.statusRed,
              color: colors.statusRed,
            }
          : variant === 'dangerSolid'
            ? {
                backgroundColor: colors.dangerFill,
                borderColor: colors.dangerFill,
                color: colors.onAccent,
              }
            : { backgroundColor: 'transparent', borderColor: 'transparent', color: colors.accent };

  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: Boolean(disabled) }}
        accessibilityHint={disabled ? disabledReason : undefined}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: base.backgroundColor, borderColor: base.borderColor },
          pressed && {
            backgroundColor:
              variant === 'primary'
                ? colors.accentFillHover
                : variant === 'dangerSolid'
                  ? colors.dangerFill
                  : colors.inkWash,
            transform: reducedMotion ? [] : [{ scale: 0.97 }],
          },
        ]}
      >
        <AppText variant="label" style={[styles.label, { color: base.color }]}>
          {label}
        </AppText>
      </Pressable>
      {disabled && disabledReason ? (
        <AppText variant="footnote" tone="muted">
          {disabledReason}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: space[1],
  },
  button: {
    minHeight: layout.tap,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: text.body.fontSize, // phone buttons use the body size (Button guide, .btn-lg)
    textAlign: 'center',
  },
});
