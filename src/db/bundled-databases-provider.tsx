import { useTheme } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import manifest from '../../assets/db/manifest.json';
import { openBundledDatabase, type BundledDatabase } from './bundled-databases';

const CATALOG: BundledDatabase = {
  name: 'catalog.db',
  assetId: require('../../assets/db/catalog.db'),
  version: manifest.catalog_version,
  versionKey: 'catalog_version',
};

const OFF: BundledDatabase = {
  name: 'off.db',
  assetId: require('../../assets/db/off.db'),
  version: manifest.off_version,
  versionKey: 'off_version',
};

type Databases = { catalog: SQLiteDatabase; off: SQLiteDatabase };

type State =
  | { status: 'loading' }
  | { status: 'ready'; databases: Databases }
  | { status: 'error'; message: string };

const DatabasesContext = createContext<Databases | null>(null);

/**
 * Copies catalog.db and off.db from the assets when the installed copy is missing or older,
 * opens both read-only and renders the children once they are ready.
 * useSQLiteContext() gives a single database, so both are provided here.
 */
export function BundledDatabasesProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    async function open() {
      const [catalog, off] = await Promise.all([
        openBundledDatabase(CATALOG),
        openBundledDatabase(OFF),
      ]);
      if (__DEV__) {
        // off.db is not shown until phase 4 adds the ODbL attribution; this proves it opened.
        const row = await off.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM products');
        console.log(
          `[db] catalog.db ${CATALOG.version}, off.db ${OFF.version}: ${row?.n} productos`,
        );
      }
      return { catalog, off };
    }
    open().then(
      (databases) => !cancelled && setState({ status: 'ready', databases }),
      (error: unknown) => !cancelled && setState({ status: 'error', message: String(error) }),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'loading') {
    return null;
  }
  if (state.status === 'error') {
    return (
      <Text style={[styles.error, { color: colors.notification }]}>
        {t('databases.error', { message: state.message })}
      </Text>
    );
  }
  return <DatabasesContext value={state.databases}>{children}</DatabasesContext>;
}

function useDatabases(): Databases {
  const databases = use(DatabasesContext);
  if (databases === null) {
    throw new Error('useCatalogDb and useOffDb need a BundledDatabasesProvider');
  }
  return databases;
}

export function useCatalogDb(): SQLiteDatabase {
  return useDatabases().catalog;
}

export function useOffDb(): SQLiteDatabase {
  return useDatabases().off;
}

const styles = StyleSheet.create({
  error: {
    fontSize: 14,
    padding: 16,
  },
});
