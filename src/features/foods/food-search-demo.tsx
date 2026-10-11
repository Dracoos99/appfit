import { useTheme } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { FoodSearchResults } from './food-search-results';
import { toFtsQuery } from './fts-query';
import { type SearchDemoFood, searchDemoFoods } from './search-demo-repository';

type SearchState =
  | { status: 'idle' }
  | { status: 'done'; foods: SearchDemoFood[] }
  | { status: 'error'; message: string };

export function FoodSearchDemo() {
  const db = useSQLiteContext();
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
    searchDemoFoods(db, ftsQuery).then(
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
        placeholder={t('searchDemo.placeholder')}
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
        <Text style={[styles.message, { color: colors.text }]}>{t('searchDemo.hint')}</Text>
      )}
      {state.status === 'error' && (
        <Text style={[styles.message, { color: colors.notification }]}>
          {t('searchDemo.error', { message: state.message })}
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
