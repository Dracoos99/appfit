import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { TextField } from '@/components/text-field';
import { useCatalogDb } from '@/db/bundled-databases-provider';
import type { SearchItem } from '@/features/diary/search';
import { layout, space, useTheme } from '@/theme';

import { searchCatalog } from './catalog-repository';
import { FoodRow } from './food-row';
import { toFtsQuery } from './fts-query';
import { useLinkFood } from './link-food-store';

/**
 * Chooses the generic food whose values a product without a nutrition label takes. Only the
 * catalog: its values have an identifiable source (docs/02 §4, "Etiquetas peruanas").
 */
export function LinkFoodScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const catalog = useCatalogDb();
  const [text, setText] = useState('');
  const [items, setItems] = useState<SearchItem[]>([]);
  const latestRequest = useRef(0);

  function handleChangeText(value: string) {
    setText(value);
    const requestId = ++latestRequest.current;
    const ftsQuery = toFtsQuery(value);
    if (ftsQuery === null) {
      setItems([]);
      return;
    }
    searchCatalog(catalog, ftsQuery).then((found) => {
      if (requestId === latestRequest.current) setItems(found);
    });
  }

  function choose(item: SearchItem) {
    if (item.origin !== 'catalog' || item.basis === 'entry') return;
    useLinkFood.getState().pick({
      origin: 'catalog',
      foodKey: item.foodKey,
      name: item.name,
      basis: item.basis,
    });
    router.back();
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('linkFood.title'),
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
        }}
      />
      <View style={styles.field}>
        <TextField
          label={t('linkFood.placeholder')}
          hint={t('linkFood.hint')}
          value={text}
          onChangeText={handleChangeText}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          autoComplete="off"
          returnKeyType="search"
        />
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.foodKey}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space[8] }]}
        renderItem={({ item }) => <FoodRow item={item} onPress={() => choose(item)} />}
        ListEmptyComponent={
          toFtsQuery(text) !== null ? (
            <AppText variant="body" tone="secondary">
              {t('linkFood.noResults', { query: text.trim() })}
            </AppText>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  field: {
    paddingHorizontal: layout.gutter,
    paddingBottom: space[2],
  },
  list: {
    paddingHorizontal: layout.gutter,
  },
});
