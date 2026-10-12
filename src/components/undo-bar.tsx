import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { layout, radius, space, useTheme } from '@/theme';

import { AppText } from './app-text';
import { TAB_BAR_SPACE } from './tab-bar';

const VISIBLE_MS = 6000;

type UndoState = {
  message: string | null;
  undo: (() => void) | null;
  /** Shows "message · Deshacer" for a few seconds; undo runs if the person taps it. */
  show: (message: string, undo: () => void) => void;
  hide: () => void;
};

/** What can be undone is done at once and offers «Deshacer» instead of asking first. */
export const useUndo = create<UndoState>((set) => ({
  message: null,
  undo: null,
  show: (message, undo) => set({ message, undo }),
  hide: () => set({ message: null, undo: null }),
}));

/** Floating dark bar above the tab bar. Mounted once, in the root layout. */
export function UndoBar({ undoLabel }: { undoLabel: string }) {
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const message = useUndo((state) => state.message);
  const undo = useUndo((state) => state.undo);
  const hide = useUndo((state) => state.hide);

  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(hide, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [message, hide]);

  if (message === null) {
    return null;
  }
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.bar,
        {
          bottom: insets.bottom + TAB_BAR_SPACE,
          backgroundColor: colors.chrome,
          borderColor: colors.chromeLine,
          boxShadow: shadows[3],
        },
      ]}
    >
      <AppText variant="footnote" style={[styles.message, { color: colors.onDark }]}>
        {message}
      </AppText>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          undo?.();
          hide();
        }}
        style={styles.action}
      >
        <AppText variant="label" style={{ color: colors.focusOnDark }}>
          {undoLabel}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space[3],
    right: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingLeft: space[4],
    paddingRight: space[1],
  },
  message: {
    flex: 1,
    paddingVertical: space[3],
  },
  action: {
    minHeight: layout.tap,
    paddingHorizontal: space[3],
    justifyContent: 'center',
  },
});
