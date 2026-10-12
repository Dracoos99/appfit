import { useTheme } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useCatalogDb } from '@/db/bundled-databases-provider';

import type { SearchItem } from '@/features/diary/search';

import { searchCatalog } from './catalog-repository';
import { FoodSearchResults } from './food-search-results';
import { toFtsQuery } from './fts-query';

type SearchState =
  | { status: 'idle' }
  | { status: 'done'; foods: SearchItem[] }
  | { status: 'error'; message: string };

export function FoodSearch() {
  const db = useCatalogDb();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  // Each keystroke starts a query. Only the latest one may update the screen, so a slow
  // answer for "aj" never replaces the answer for "aji".
  const latestRequest = useRef(0);

  function handleChangeText(value: string) {
    setText(value);
    const requestId = ++latestRequest.current;
    const ftsQuery = toFtsQuery(value);
    if (ftsQuery === null) {
      setState({ status: 'idle' });
      return;
    }
    searchCatalog(db, ftsQuery).then(
      (foods) => {
        if (requestId === latestRequest.current) {
          setState({ status: 'done', foods });
        }
      },
      (error: unknown) => {
        if (requestId === latestRequest.current) {
          setState({ status: 'error', message: String(error) });
        }
      },
    );
  }

  return (
    <View style={styles.container}>
      <TextInput
        value={text}
        onChangeText={handleChangeText}
        placeholder={t('foodSearch.placeholder')}
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        returnKeyType="search"
        style={[
          styles.input,
          { color: colors.text, borderColor: colors.border, backgroundColor: colors.card },
        ]}
      />
      {state.status === 'idle' && (
        <Text style={[styles.message, { color: colors.text }]}>{t('foodSearch.hint')}</Text>
      )}
      {state.status === 'error' && (
        <Text style={[styles.message, { color: colors.notification }]}>
          {t('foodSearch.error', { message: state.message })}
        </Text>
      )}
      {state.status === 'done' && <FoodSearchResults foods={state.foods} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  input: {
    fontSize: 17,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  message: {
    fontSize: 14,
    paddingVertical: 8,
  },
});
