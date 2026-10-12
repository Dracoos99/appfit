import { useTheme } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { formatKcal } from '@/i18n/format';

import type { SearchItem } from '@/features/diary/search';

import { isFoodGroupCode } from './food-groups';

type Props = {
  foods: SearchItem[];
};

// No visual design yet (docs/05-estilos.md): navigation theme colors keep the text
// readable in light and dark mode until src/theme/ arrives in phase 2.
export function FoodSearchResults({ foods }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  function describe(food: SearchItem): string {
    const group = isFoodGroupCode(food.groupCode) ? t(`foodGroups.${food.groupCode}`) : null;
    // A missing value is "sin dato", never 0 (CLAUDE.md, domain rules).
    const energy =
      food.energyKcal === null
        ? t('foodSearch.energyMissing')
        : t(food.basis === '100ml' ? 'foodSearch.energyPer100ml' : 'foodSearch.energyPer100g', {
            value: formatKcal(food.energyKcal),
          });
    return group ? `${group} · ${energy}` : energy;
  }

  if (foods.length === 0) {
    return (
      <Text style={[styles.message, { color: colors.text }]}>{t('foodSearch.noResults')}</Text>
    );
  }

  return (
    <FlatList
      data={foods}
      keyExtractor={(food) => `${food.origin}|${food.foodKey}`}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <Text style={[styles.message, { color: colors.text }]}>
          {t('foodSearch.resultCount', { count: foods.length })}
        </Text>
      }
      renderItem={({ item }) => (
        <View style={[styles.row, { borderBottomColor: colors.border }]}>
          <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
          <Text style={[styles.detail, { color: colors.text }]}>{describe(item)}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  message: {
    fontSize: 14,
    paddingVertical: 8,
  },
  row: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: {
    fontSize: 17,
  },
  detail: {
    fontSize: 13,
    opacity: 0.7,
  },
});
