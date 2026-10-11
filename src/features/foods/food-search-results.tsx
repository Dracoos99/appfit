import { useTheme } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type { SearchDemoFood } from './search-demo-repository';

type Props = {
  foods: SearchDemoFood[];
};

// Phase 0 has no visual design (docs/05-estilos.md): navigation theme colors keep the
// text readable in light and dark mode until src/theme/ arrives in phase 2.
export function FoodSearchResults({ foods }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  if (foods.length === 0) {
    return (
      <Text style={[styles.message, { color: colors.text }]}>{t('searchDemo.noResults')}</Text>
    );
  }

  return (
    <FlatList
      data={foods}
      keyExtractor={(food) => String(food.id)}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <Text style={[styles.message, { color: colors.text }]}>
          {t('searchDemo.resultCount', { count: foods.length })}
        </Text>
      }
      renderItem={({ item }) => (
        <View style={[styles.row, { borderBottomColor: colors.border }]}>
          <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
          <Text style={[styles.group, { color: colors.text }]}>{item.groupName}</Text>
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
  group: {
    fontSize: 13,
    opacity: 0.7,
  },
});
