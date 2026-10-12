import '@/i18n';

import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { UndoBar } from '@/components/undo-bar';
import { BundledDatabasesProvider } from '@/db/bundled-databases-provider';
import { userDb, useUserDbMigrations } from '@/db/user-db';
import { getSetting } from '@/db/user-repository';
import { setReminderHandler } from '@/features/settings/reminders-native';
import { space, text, useTheme, type Theme } from '@/theme';
import { useAppearance } from '@/theme/appearance';
import { FONTS } from '@/theme/fonts';

// Keep the splash until the fonts, user.db and the appearance preference are ready, so the
// first frame already has the right theme (docs/estilos rule 58).
SplashScreen.preventAutoHideAsync();

// A reminder that arrives while the app is open still shows as a notification.
setReminderHandler();

function navigationTheme(theme: Theme) {
  const base = theme.name === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.accent,
      background: theme.colors.bg,
      card: theme.colors.bg,
      text: theme.colors.text,
      border: theme.colors.divider,
      notification: theme.colors.statusRed,
    },
  };
}

export default function RootLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const migrations = useUserDbMigrations();
  const appearanceReady = useAppearance((state) => state.loaded);

  useEffect(() => {
    if (migrations.success) {
      useAppearance.getState().setPreference(getSetting(userDb, 'appearance'));
    }
  }, [migrations.success]);

  const ready = (fontsLoaded || fontError !== null) && appearanceReady;
  useEffect(() => {
    if (ready || migrations.error) {
      SplashScreen.hideAsync();
    }
  }, [ready, migrations.error]);

  useEffect(() => {
    // The window behind the app, seen during transitions and under the keyboard.
    SystemUI.setBackgroundColorAsync(theme.colors.bg);
  }, [theme.colors.bg]);

  if (migrations.error) {
    return (
      <View style={[styles.error, { backgroundColor: theme.colors.bg }]}>
        <Text style={[text.body, { color: theme.colors.statusRed }]}>
          {t('startup.userDbError', { message: migrations.error.message })}
        </Text>
      </View>
    );
  }
  if (!ready) {
    return null;
  }

  return (
    <ThemeProvider value={navigationTheme(theme)}>
      <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
      <BundledDatabasesProvider>
        <Stack screenOptions={{ headerShown: false }} />
        <UndoBar undoLabel={t('diary.undo')} />
      </BundledDatabasesProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  error: {
    flex: 1,
    padding: space[4],
    justifyContent: 'center',
  },
});
