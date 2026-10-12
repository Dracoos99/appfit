import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, layout, space, useTheme } from '@/theme';

import { AppText } from './app-text';
import { TAB_BAR_SPACE } from './tab-bar';

type Props = {
  /** Title of a screen that is the screen itself (hero) or serves another (display). */
  title: string;
  titleSize?: 'hero' | 'display';
  /** The 18 px line under a hero title. */
  subtitle?: string;
  children: ReactNode;
  /** Actions at the end; the main one must fit the first screen when it matters (rule 30). */
  footer?: ReactNode;
  /** A screen that serves another: native header with the back arrow and no title. */
  withBackHeader?: boolean;
  /** A tab screen: its last content stays clear of the floating tab bar. */
  withTabBar?: boolean;
  /** Small controls at the end of the title row, such as the day arrows. */
  headerEnd?: ReactNode;
};

/** A scrolling screen on the ground color, with the 16 dp phone gutter. */
export function Screen({
  title,
  titleSize = 'hero',
  subtitle,
  children,
  footer,
  withBackHeader,
  withTabBar,
  headerEnd,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="height" style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={
          withBackHeader
            ? {
                headerShown: true,
                title: '',
                headerShadowVisible: false,
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
              }
            : { headerShown: false }
        }
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: (withBackHeader ? 0 : insets.top) + space[6],
            paddingBottom: insets.bottom + space[8] + (withTabBar ? TAB_BAR_SPACE : 0),
          },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={styles.header}>
            <AppText
              variant={titleSize === 'hero' ? 'heroSm' : 'display'}
              accessibilityRole="header"
            >
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="headline" tone="secondary" style={styles.subtitle}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
          {headerEnd ? <View style={styles.headerEnd}>{headerEnd}</View> : null}
        </View>
        {children}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** A titled group inside a screen: more space above the title than below. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? (
        <AppText variant="headline" accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.gutter,
    gap: space[6],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
  },
  header: {
    flex: 1,
    gap: space[2],
  },
  headerEnd: {
    flexDirection: 'row',
    gap: space[2],
  },
  subtitle: {
    fontFamily: fontFamily[400], // the line under a title is regular, not semibold
  },
  section: {
    gap: space[3],
  },
  footer: {
    gap: space[2],
    paddingTop: space[2],
  },
});
