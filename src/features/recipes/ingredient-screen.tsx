import { Stack, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { TextField } from '@/components/text-field';
import { useCatalogDb, useOffDb } from '@/db/bundled-databases-provider';
import { listCachedProducts } from '@/db/off-cache-repository';
import { userDb } from '@/db/user-db';
import {
  cachedProductItems,
  combineResults,
  type SearchItem,
  type SearchSection,
} from '@/features/diary/search';
import { searchCatalog } from '@/features/foods/catalog-repository';
import { FoodRow } from '@/features/foods/food-row';
import { toFtsQuery } from '@/features/foods/fts-query';
import { loadCustomFoods, loadFood, searchItemFromDetail } from '@/features/foods/load-food';
import { OffAttribution } from '@/features/foods/off-attribution';
import { searchProducts } from '@/features/foods/off-repository';
import { layout, space, useTheme } from '@/theme';

import { useIngredientPick } from './ingredient-store';

const TITLES = {
  custom: 'search.custom',
  history: 'search.history',
  catalog: 'search.catalog',
  off: 'search.off',
} as const satisfies Record<SearchSection, string>;

/** Chooses an ingredient for a recipe: own foods, the catalog and Open Food Facts. */
export function IngredientScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const catalog = useCatalogDb();
  const off = useOffDb();
  const dbs = useMemo(() => ({ catalog, off, user: userDb }), [catalog, off]);
  const [text, setText] = useState('');
  const [sections, setSections] = useState<{ section: SearchSection; items: SearchItem[] }[]>([]);
  const latestRequest = useRef(0);

  function handleChangeText(value: string) {
    setText(value);
    const requestId = ++latestRequest.current;
    const ftsQuery = toFtsQuery(value);
    if (ftsQuery === null) {
      setSections([]);
      return;
    }
    Promise.all([
      searchCatalog(catalog, ftsQuery),
      searchProducts(off, ftsQuery),
      loadCustomFoods(dbs),
    ]).then(([catalogItems, offItems, own]) => {
      if (requestId !== latestRequest.current) return;
      setSections(
        combineResults(
          {
            custom: own.map(searchItemFromDetail),
            history: [],
            catalog: catalogItems,
            off: cachedProductItems(listCachedProducts(userDb), value, offItems),
          },
          value,
        ),
      );
    });
  }

  async function choose(item: SearchItem) {
    if (item.origin === 'recipe') return; // a recipe is not an ingredient of another
    const food = await loadFood(dbs, { origin: item.origin, foodKey: item.foodKey });
    if (food === null) return;
    useIngredientPick.getState().pick(food);
    router.back();
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('ingredient.title'),
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
        }}
      />
      <View style={styles.field}>
        <TextField
          label={t('ingredient.placeholder')}
          value={text}
          onChangeText={handleChangeText}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          autoComplete="off"
          returnKeyType="search"
        />
      </View>
      <SectionList
        sections={sections.map(({ section, items }) => ({
          key: section,
          title: t(TITLES[section]),
          data: items,
          off: section === 'off',
        }))}
        keyExtractor={(item) => `${item.origin}|${item.foodKey}`}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space[8] }]}
        renderSectionHeader={({ section }) => (
          <AppText variant="label" tone="secondary" style={styles.sectionTitle}>
            {section.title}
          </AppText>
        )}
        renderSectionFooter={({ section }) => (section.off ? <OffAttribution /> : null)}
        renderItem={({ item }) => <FoodRow item={item} onPress={() => choose(item)} />}
        ListEmptyComponent={
          toFtsQuery(text) !== null ? (
            <AppText variant="body" tone="secondary">
              {t('ingredient.noResults', { query: text.trim() })}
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
  sectionTitle: {
    paddingTop: space[6],
    paddingBottom: space[1],
  },
});
