import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useCatalogDb, useOffDb } from '@/db/bundled-databases-provider';
import { appEnv, userDb } from '@/db/user-db';
import { useDiaryDay } from '@/features/diary/diary-day';
import { dateParam, mealParam } from '@/features/diary/route-params';
import { radius, space, useTheme } from '@/theme';

import {
  cleanBarcode,
  isValidBarcode,
  kindOfScan,
  SCANNED_KINDS,
  type BarcodeKind,
} from './barcode';
import { lookupBarcode, type LookupResult } from './lookup';
import { createLookupSources } from './lookup-sources';
import { offClient } from './off-client';

type Phase =
  | { status: 'scanning' }
  | { status: 'looking'; code: string }
  | { status: 'missing'; result: Exclude<LookupResult, { status: 'found' }> };

const MESSAGES = {
  not_found: 'scan.notFound',
  offline: 'scan.offline',
  rate_limited: 'scan.rateLimited',
  server: 'scan.server',
} as const;

/**
 * Reads a barcode and opens its product: own products, catalog, off.db, the cache and, with
 * a connection, Open Food Facts (docs/04, phase 4). Without the camera, the code is typed.
 */
export function ScanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');

  const catalog = useCatalogDb();
  const off = useOffDb();
  const sources = useMemo(
    () => createLookupSources({ catalog, off, user: userDb }, appEnv, offClient),
    [catalog, off],
  );

  // The camera runs only while this screen is in front.
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ status: 'scanning' });
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState<string | undefined>();
  // The scanner reports the same code many times per second: only the first read counts.
  const handled = useRef(false);
  // A lookup can take up to 8 s: if the person leaves meanwhile, its answer is dropped
  // instead of replacing whatever screen they went to.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function look(code: string, kind: BarcodeKind) {
    setPhase({ status: 'looking', code });
    let result: LookupResult;
    try {
      result = await lookupBarcode(code, kind, sources);
    } catch {
      // A failing read must not leave the screen waiting: offer to create the product.
      result = { status: 'server', barcode: code };
    }
    if (!mounted.current) return;
    if (result.status === 'found') {
      router.replace({
        pathname: '/food',
        params: { origin: result.food.origin, key: result.food.foodKey, date, meal },
      });
    } else {
      setPhase({ status: 'missing', result });
    }
  }

  function onScanned(scan: BarcodeScanningResult) {
    if (handled.current) return;
    const code = cleanBarcode(scan.data);
    if (code === '') return;
    handled.current = true;
    look(code, kindOfScan(scan.type));
  }

  function searchTyped() {
    const code = cleanBarcode(typed);
    if (!isValidBarcode(code)) {
      setTypedError(t('scan.codeError'));
      return;
    }
    setTypedError(undefined);
    handled.current = true;
    look(code, 'manual');
  }

  function scanAgain() {
    handled.current = false;
    setTyped('');
    setTyping(false);
    setPhase({ status: 'scanning' });
  }

  const granted = permission?.granted === true;

  if (phase.status === 'looking') {
    return (
      <Screen withBackHeader title={t('scan.title')} titleSize="display">
        <View style={styles.looking}>
          <ActivityIndicator color={colors.accent} />
          <AppText variant="body" tone="secondary" tabular>
            {t('scan.looking', { code: phase.code })}
          </AppText>
        </View>
      </Screen>
    );
  }

  if (phase.status === 'missing') {
    const { result } = phase;
    return (
      <Screen
        withBackHeader
        title={t('scan.title')}
        titleSize="display"
        footer={
          <>
            <Button
              label={t('scan.createFromLabel')}
              onPress={() =>
                router.replace({
                  pathname: '/custom-food',
                  params: { date, meal, barcode: result.barcode },
                })
              }
            />
            <Button variant="secondary" label={t('scan.scanAnother')} onPress={scanAgain} />
          </>
        }
      >
        <Callout tone={result.status === 'not_found' ? 'info' : 'warn'}>
          {t(MESSAGES[result.status], { code: result.barcode })}
        </Callout>
      </Screen>
    );
  }

  if (typing) {
    return (
      <Screen withBackHeader title={t('scan.title')} titleSize="display">
        <TextField
          label={t('scan.codeLabel')}
          hint={t('scan.codeHint')}
          value={typed}
          onChangeText={(value) => {
            setTyped(value);
            setTypedError(undefined);
          }}
          keyboardType="number-pad"
          autoFocus
          returnKeyType="search"
          onSubmitEditing={searchTyped}
          error={typedError}
        />
        <View style={styles.actions}>
          <Button label={t('scan.search')} onPress={searchTyped} />
          <Button variant="ghost" label={t('scan.useCamera')} onPress={scanAgain} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen withBackHeader title={t('scan.title')} titleSize="display">
      {permission === null ? null : granted ? (
        <View style={styles.actions}>
          <View style={[styles.camera, { backgroundColor: colors.chrome }]}>
            {focused ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: [...SCANNED_KINDS] }}
                onBarcodeScanned={onScanned}
                accessibilityLabel={t('scan.camera')}
              />
            ) : null}
          </View>
          <AppText variant="footnote" tone="secondary">
            {t('scan.hint')}
          </AppText>
        </View>
      ) : (
        <View style={styles.actions}>
          <Callout tone={permission.canAskAgain ? 'info' : 'warn'}>
            {t(permission.canAskAgain ? 'scan.permissionText' : 'scan.blockedText')}
          </Callout>
          {permission.canAskAgain ? (
            <Button label={t('scan.allowCamera')} onPress={requestPermission} />
          ) : (
            <Button label={t('scan.openSettings')} onPress={() => Linking.openSettings()} />
          )}
        </View>
      )}
      <Button
        variant={granted ? 'secondary' : 'ghost'}
        label={t('scan.typeCode')}
        onPress={() => {
          handled.current = true; // no reads while typing
          setTyping(true);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: space[3],
  },
  camera: {
    aspectRatio: 4 / 3,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  looking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
});
