import { StyleSheet, View, type ViewProps } from 'react-native';

import { layout, radius, space, useTheme } from '@/theme';

/** A panel on the ground: sheet color, soft shadow, no hard border (Card guide). */
export function Panel({ style, ...props }: ViewProps) {
  const { colors, shadows } = useTheme();
  return (
    <View
      {...props}
      style={[
        styles.panel,
        { backgroundColor: colors.sheet, borderColor: colors.edge, boxShadow: shadows[1] },
        style,
      ]}
    />
  );
}

/**
 * The tray around the protagonist card: one per screen (rule 21). A darker 6 px border
 * with a line of light on top, like the bezel of a device.
 */
export function Bezel({ style, children, ...props }: ViewProps) {
  const { colors, shadows } = useTheme();
  return (
    <View
      {...props}
      style={[styles.bezel, { backgroundColor: colors.bezel, borderTopColor: colors.lift }, style]}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.sheet, borderColor: colors.edge, boxShadow: shadows[1] },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

/** A quiet box inside a card, without shadow: never a card inside a card (rule 23). */
export function Well({ style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return <View {...props} style={[styles.well, { backgroundColor: colors.surface2 }, style]} />;
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: layout.panelPad,
    gap: space[3],
  },
  bezel: {
    borderRadius: radius.xl,
    padding: 6,
    borderTopWidth: 1,
  },
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    padding: space[5],
    gap: space[3],
  },
  well: {
    borderRadius: radius.sm,
    padding: space[3],
    gap: space[1],
  },
});
