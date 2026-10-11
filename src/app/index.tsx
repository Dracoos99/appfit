import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FoodSearchDemo } from '@/features/foods/food-search-demo';

export default function IndexScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('searchDemo.title') }} />
      <FoodSearchDemo />
    </>
  );
}
