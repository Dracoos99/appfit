import '@/i18n';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { BundledDatabasesProvider } from '@/db/bundled-databases-provider';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <BundledDatabasesProvider>
        <Stack />
      </BundledDatabasesProvider>
    </ThemeProvider>
  );
}
