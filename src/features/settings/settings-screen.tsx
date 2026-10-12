import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen, Section } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { Panel } from '@/components/surfaces';
import { SwitchRow } from '@/components/switch-row';
import { TextField } from '@/components/text-field';
import { appEnv, userDb } from '@/db/user-db';
import { setSetting, settingQuery, settingValue, type Appearance } from '@/db/user-repository';
import { formatNumber, formatTime } from '@/i18n/format';
import { space, useTheme } from '@/theme';
import { useAppearance } from '@/theme/appearance';

import { pickBackup, safetyCopy, shareBackup, shareDiaryCsv, shareSafetyCopy } from './data-files';
import { parseWaterGoal } from './data-names';
import { CSV_COLUMNS, type CsvLabels } from './diary-csv';
import {
  ensurePermission,
  normalizeReminders,
  REMINDER_KEYS,
  type ReminderKey,
  type Reminders,
} from './reminders';
import { applySavedReminders, notificationsApi } from './reminders-native';
import { usePendingRestore } from './restore-store';

const pad = (value: number) => String(value).padStart(2, '0');

/** "Ajustes" (docs/04, screens of version 1.0): reminders, water, data, appearance, about. */
export function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const appearance = useAppearance((state) => state.preference);
  const setAppearance = useAppearance((state) => state.setPreference);

  const remindersRow = useLiveQuery(settingQuery(userDb, 'reminders'));
  const waterRow = useLiveQuery(settingQuery(userDb, 'water_goal_ml'));
  const reminders = normalizeReminders(settingValue('reminders', remindersRow.data[0]));
  const waterGoal = settingValue('water_goal_ml', waterRow.data[0]);

  const [denied, setDenied] = useState(false);
  const [waterText, setWaterText] = useState<string | null>(null);
  const [waterError, setWaterError] = useState<string | undefined>();
  const [waterSaved, setWaterSaved] = useState<number | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [hasSafetyCopy] = useState(() => safetyCopy() !== null);

  function changeAppearance(value: Appearance) {
    setSetting(userDb, appEnv, 'appearance', value);
    setAppearance(value);
  }

  // --- Reminders ---
  async function saveReminders(next: Reminders) {
    setSetting(userDb, appEnv, 'reminders', next);
    await applySavedReminders(userDb);
  }

  async function toggleReminder(key: ReminderKey, on: boolean) {
    if (on) {
      // The first time, Android asks for the permission (after the channel exists).
      const granted = await ensurePermission(notificationsApi);
      setDenied(!granted);
      if (!granted) return;
    }
    await saveReminders({ ...reminders, [key]: { ...reminders[key], on } });
  }

  function chooseTime(key: ReminderKey) {
    const [hour, minute] = reminders[key].time.split(':').map(Number);
    DateTimePickerAndroid.open({
      value: new Date(2026, 0, 1, hour, minute),
      mode: 'time',
      onValueChange: (_event, chosen) => {
        const time = `${pad(chosen.getHours())}:${pad(chosen.getMinutes())}`;
        saveReminders({ ...reminders, [key]: { ...reminders[key], time } });
      },
    });
  }

  // --- Water ---
  function saveWater() {
    const value = parseWaterGoal(waterText ?? String(waterGoal));
    if (value === null) {
      setWaterError(t('settings.waterError'));
      return;
    }
    setSetting(userDb, appEnv, 'water_goal_ml', value);
    setWaterText(null);
    setWaterSaved(value);
  }

  // --- Data ---
  async function run(task: () => Promise<void>) {
    setDataError(null);
    try {
      await task();
    } catch (error) {
      setDataError(t('settings.fileError', { message: String(error) }));
    }
  }

  const csvLabels: CsvLabels = {
    headers: Object.fromEntries(
      CSV_COLUMNS.map((column) => [column, t(`csv.${column}`)]),
    ) as CsvLabels['headers'],
    meal: (meal) => t(`meals.${meal}`),
    origin: (origin) => t(`csv.origin_${origin}`),
  };

  async function restore() {
    const parsed = await pickBackup();
    if (parsed === null) return;
    if (!parsed.ok) {
      setDataError(t(`settings.backupError_${parsed.error}`));
      return;
    }
    usePendingRestore.getState().set(parsed.backup);
    router.push('/restore');
  }

  return (
    <Screen withBackHeader title={t('settings.title')} titleSize="display">
      <Section title={t('reminders.title')}>
        <Panel>
          {REMINDER_KEYS.map((key, index) => {
            const name = t(`reminders.label_${key}`);
            return (
              <View
                key={key}
                style={[
                  styles.reminder,
                  index > 0 && { borderTopColor: colors.dividerSoft, borderTopWidth: 1 },
                ]}
              >
                <SwitchRow
                  label={name}
                  hint={
                    reminders[key].on
                      ? t('reminders.at', { time: formatTime(reminders[key].time) })
                      : t('reminders.off')
                  }
                  value={reminders[key].on}
                  onChange={(on) => run(() => toggleReminder(key, on))}
                />
                {reminders[key].on ? (
                  <Button
                    variant="ghost"
                    label={t('reminders.changeTimeShort')}
                    accessibilityLabel={t('reminders.changeTime', { name })}
                    onPress={() => chooseTime(key)}
                  />
                ) : null}
              </View>
            );
          })}
        </Panel>
        <AppText variant="footnote" tone="muted">
          {t('reminders.note')}
        </AppText>
        {denied ? (
          <View style={styles.group}>
            <Callout tone="warn">{t('reminders.denied')}</Callout>
            <Button
              variant="secondary"
              label={t('reminders.openSettings')}
              onPress={() => Linking.openSettings()}
            />
          </View>
        ) : null}
      </Section>

      <Section title={t('settings.waterTitle')}>
        <TextField
          label={t('settings.waterGoal')}
          unit="ml"
          value={waterText ?? String(waterGoal)}
          onChangeText={(value) => {
            setWaterText(value);
            setWaterError(undefined);
            setWaterSaved(null);
          }}
          keyboardType="number-pad"
          hint={t('settings.waterHint')}
          error={waterError}
        />
        <Button variant="secondary" label={t('settings.waterSave')} onPress={saveWater} />
        {waterSaved !== null ? (
          <AppText variant="footnote" tone="secondary">
            {t('settings.waterSaved', { ml: formatNumber(waterSaved) })}
          </AppText>
        ) : null}
      </Section>

      <Section title={t('settings.dataTitle')}>
        <AppText variant="footnote" tone="secondary">
          {t('settings.dataHint')}
        </AppText>
        <Button
          variant="secondary"
          label={t('settings.backup')}
          onPress={() => run(() => shareBackup(userDb))}
        />
        <Button
          variant="secondary"
          label={t('settings.csv')}
          onPress={() => run(() => shareDiaryCsv(userDb, csvLabels))}
        />
        <Button variant="danger" label={t('settings.restore')} onPress={() => run(restore)} />
        {hasSafetyCopy ? (
          <Button
            variant="ghost"
            label={t('settings.safetyCopy')}
            onPress={() => run(shareSafetyCopy)}
          />
        ) : null}
        {dataError ? <Callout tone="error">{dataError}</Callout> : null}
      </Section>

      <Section title={t('settings.appearance')}>
        <SegmentedControl
          accessibilityLabel={t('settings.appearance')}
          options={[
            { value: 'automatic', label: t('settings.appearanceAutomatic') },
            { value: 'light', label: t('settings.appearanceLight') },
            { value: 'dark', label: t('settings.appearanceDark') },
          ]}
          value={appearance}
          onChange={changeAppearance}
        />
        <AppText variant="footnote" tone="muted">
          {t('settings.appearanceHint')}
        </AppText>
      </Section>

      <Section title={t('settings.aboutTitle')}>
        <Button
          variant="secondary"
          label={t('settings.about')}
          onPress={() => router.push('/about')}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  reminder: {
    paddingVertical: space[1],
  },
  group: {
    gap: space[3],
  },
});
