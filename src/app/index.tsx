import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FoodSearch } from '@/features/foods/food-search';

export default function IndexScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('foodSearch.title') }} />
      <FoodSearch />
    </>
  );
}
