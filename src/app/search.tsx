import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FoodSearch } from '@/features/foods/food-search';
import { useTheme } from '@/theme';

// The phase 1 search over the real catalog. Its final design arrives with the diary (phase 3).
export default function SearchScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('foodSearch.title'),
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
        }}
      />
      <FoodSearch />
    </>
  );
}
