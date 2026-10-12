import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { StarIcon } from '@/components/icons';
import { TextField } from '@/components/text-field';
import { useCatalogDb, useOffDb } from '@/db/bundled-databases-provider';
import { favoritesQuery, foodHistory, type FoodRef } from '@/db/diary-repository';
import { listCachedProducts } from '@/db/off-cache-repository';
import { userDb } from '@/db/user-db';
import { useDiaryDay } from '@/features/diary/diary-day';
import { dateParam, mealParam } from '@/features/diary/route-params';
import {
  cachedProductItems,
  combineResults,
  type SearchItem,
  type SearchSection,
} from '@/features/diary/search';
import { layout, space, useTheme } from '@/theme';

import { searchCatalog } from './catalog-repository';
import { FoodRow } from './food-row';
import { toFtsQuery } from './fts-query';
import { loadCustomFoods, loadFood, loadRecipes, searchItemFromDetail } from './load-food';
import { OffAttribution } from './off-attribution';
import { searchProducts } from './off-repository';

type ListSection = { key: string; title: string; data: SearchItem[]; off?: boolean };

type Results =
  | { status: 'idle' }
  | { status: 'done'; query: string; sections: { section: SearchSection; items: SearchItem[] }[] }
  | { status: 'error'; message: string };

const SECTION_TITLES = {
  custom: 'search.custom',
  history: 'search.history',
  catalog: 'search.catalog',
  off: 'search.off',
} as const satisfies Record<SearchSection, string>;

/** Search of docs/02 §9 for one meal of one day: own foods, history, catalog, products. */
export function SearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');

  const catalog = useCatalogDb();
  const off = useOffDb();
  const dbs = useMemo(() => ({ catalog, off, user: userDb }), [catalog, off]);

  const [text, setText] = useState('');
  const [results, setResults] = useState<Results>({ status: 'idle' });
  // Each keystroke starts a query; only the latest may update the screen, so a slow answer
  // for "aj" never replaces the answer for "aji".
  const latestRequest = useRef(0);

  // Without text: favorites, recent and frequent. Read once, when the screen opens.
  const [history] = useState(() => foodHistory(userDb, { limit: 8 }));
  const [recipes, setRecipes] = useState<SearchItem[]>([]);
  useEffect(() => {
    let cancelled = false;
    loadRecipes(dbs).then((found) => {
      if (!cancelled) setRecipes(found.map(searchItemFromDetail));
    });
    return () => {
      cancelled = true;
    };
  }, [dbs]);
  const favoriteRows = useLiveQuery(favoritesQuery(userDb));
  const [favorites, setFavorites] = useState<SearchItem[]>([]);
  useEffect(() => {
    let cancelled = false;
    const refs = favoriteRows.data.filter(
      (row): row is typeof row & FoodRef => row.origin !== 'quick',
    );
    Promise.all(refs.map((ref) => loadFood(dbs, ref))).then((foods) => {
      if (!cancelled) {
        setFavorites(foods.flatMap((food) => (food ? [searchItemFromDetail(food)] : [])));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [favoriteRows.data, dbs]);

  function handleChangeText(value: string) {
    setText(value);
    const requestId = ++latestRequest.current;
    const ftsQuery = toFtsQuery(value);
    if (ftsQuery === null) {
      setResults({ status: 'idle' });
      return;
    }
    Promise.all([
      searchCatalog(catalog, ftsQuery),
      searchProducts(off, ftsQuery),
      loadCustomFoods(dbs),
      loadRecipes(dbs),
    ]).then(
      ([catalogItems, offItems, customFoods, recipes]) => {
        if (requestId !== latestRequest.current) return;
        const sections = combineResults(
          {
            // Own foods and own recipes share the first block.
            custom: [...recipes, ...customFoods].map(searchItemFromDetail),
            history: foodHistory(userDb, { limit: 200 }).recent,
            catalog: catalogItems,
            // off.db, then the products found earlier through the API (off_cache).
            off: cachedProductItems(listCachedProducts(userDb), value, offItems),
          },
          value,
        );
        setResults({ status: 'done', query: value.trim(), sections });
      },
      (error: unknown) => {
        if (requestId === latestRequest.current) {
          setResults({ status: 'error', message: String(error) });
        }
      },
    );
  }

  const recentKeys = new Set(history.recent.map((item) => `${item.origin}|${item.foodKey}`));
  const sections: ListSection[] =
    results.status === 'done'
      ? results.sections.map(({ section, items }) => ({
          key: section,
          title: t(SECTION_TITLES[section]),
          data: items,
          off: section === 'off',
        }))
      : results.status === 'idle'
        ? [
            { key: 'favorites', title: t('search.favorites'), data: favorites },
            { key: 'recipes', title: t('search.recipes'), data: recipes },
            { key: 'recent', title: t('search.recent'), data: history.recent },
            {
              key: 'frequent',
              title: t('search.frequent'),
              // Used more than once and not already in the recent list.
              data: history.frequent.filter(
                (item) => item.uses > 1 && !recentKeys.has(`${item.origin}|${item.foodKey}`),
              ),
            },
          ].filter((section) => section.data.length > 0)
        : [];

  function open(item: SearchItem) {
    router.push({
      pathname: '/food',
      params: { origin: item.origin, key: item.foodKey, date, meal },
    });
  }

  const createFood = (
    <Button
      variant="secondary"
      label={t('search.createFood')}
      onPress={() => router.push({ pathname: '/custom-food', params: { date, meal } })}
    />
  );

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('search.title', { meal: t(`meals.${meal}`) }),
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
        }}
      />
      <View style={styles.field}>
        <TextField
          label={t('search.placeholder')}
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
        sections={sections}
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
        renderItem={({ item }) => <FoodRow item={item} onPress={() => open(item)} />}
        ListHeaderComponent={
          results.status === 'idle' ? (
            <View style={styles.shortcuts}>
              <Button
                variant="secondary"
                label={t('search.scan')}
                onPress={() => router.push({ pathname: '/scan', params: { date, meal } })}
              />
              <Button
                variant="secondary"
                label={t('search.quickEntry')}
                onPress={() => router.push({ pathname: '/quick-entry', params: { date, meal } })}
              />
              {createFood}
              <Button
                variant="secondary"
                label={t('search.createRecipe')}
                onPress={() => router.push({ pathname: '/recipe', params: { date, meal } })}
              />
            </View>
          ) : null
        }
        ListEmptyComponent={
          results.status === 'error' ? (
            <AppText variant="body" tone="red">
              {t('search.error', { message: results.message })}
            </AppText>
          ) : results.status === 'done' ? (
            <View style={styles.noResults}>
              <AppText variant="body" tone="secondary">
                {t('search.noResults', { query: results.query })}
              </AppText>
              {createFood}
            </View>
          ) : (
            <EmptyState
              icon={<StarIcon color={colors.textMuted} size={24} />}
              title={t('search.emptyTitle')}
              text={t('search.emptyText')}
            />
          )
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
  shortcuts: {
    gap: space[2],
    paddingTop: space[2],
    paddingBottom: space[2],
  },
  noResults: {
    gap: space[3],
    paddingTop: space[4],
  },
  sectionTitle: {
    paddingTop: space[6],
    paddingBottom: space[1],
  },
});
