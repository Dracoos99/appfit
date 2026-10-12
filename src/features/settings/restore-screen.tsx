import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen, Section } from '@/components/screen';
import { Panel } from '@/components/surfaces';
import { backupCounts, restoreBackup } from '@/db/backup';
import { userDb } from '@/db/user-db';
import { getSetting } from '@/db/user-repository';
import { formatNumber, formatTimestamp } from '@/i18n/format';
import { space, useTheme } from '@/theme';
import { useAppearance } from '@/theme/appearance';

import { saveSafetyCopy } from './data-files';
import { applyRestoredReminders } from './reminders-native';
import { usePendingRestore } from './restore-store';

/**
 * Confirms a restore on the page (never in a dialog): the date of the backup, what it has,
 * and a filled red button. A copy of the current data is kept before replacing them.
 */
export function RestoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const backup = usePendingRestore((state) => state.backup);
  const [status, setStatus] = useState<'idle' | 'done' | { error: string }>('idle');
  const [remindersDenied, setRemindersDenied] = useState(false);

  if (backup === null && status === 'idle') {
    return (
      <Screen withBackHeader title={t('restore.title')} titleSize="display">
        <AppText variant="body" tone="secondary">
          {t('restore.none')}
        </AppText>
      </Screen>
    );
  }

  async function confirm() {
    if (backup === null) return;
    try {
      saveSafetyCopy(userDb);
      restoreBackup(userDb, backup);
    } catch (error) {
      setStatus({ error: String(error) });
      return;
    }
    usePendingRestore.getState().set(null);
    // What the backup brought now rules: its appearance and its reminders.
    useAppearance.getState().setPreference(getSetting(userDb, 'appearance'));
    const reminders = await applyRestoredReminders(userDb).catch(() => 'none' as const);
    setRemindersDenied(reminders === 'denied');
    setStatus('done');
  }

  if (status === 'done') {
    return (
      <Screen
        withBackHeader
        title={t('restore.title')}
        titleSize="display"
        footer={<Button label={t('restore.goToday')} onPress={() => router.dismissTo('/today')} />}
      >
        <Callout tone="ok" title={t('restore.doneTitle')}>
          {t('restore.done')}
        </Callout>
        {remindersDenied ? (
          <>
            <Callout tone="warn">{t('reminders.denied')}</Callout>
            <Button
              variant="secondary"
              label={t('reminders.openSettings')}
              onPress={() => Linking.openSettings()}
            />
          </>
        ) : null}
      </Screen>
    );
  }

  const counts = backup ? backupCounts(backup) : {};
  return (
    <Screen
      withBackHeader
      title={t('restore.title')}
      titleSize="display"
      subtitle={
        backup ? t('restore.subtitle', { date: formatTimestamp(backup.exportedAt) }) : undefined
      }
      footer={
        <>
          <Button variant="dangerSolid" label={t('restore.confirm')} onPress={confirm} />
          <Button variant="secondary" label={t('restore.cancel')} onPress={() => router.back()} />
        </>
      }
    >
      <Callout tone="warn" title={t('restore.warningTitle')}>
        {t('restore.warning')}
      </Callout>
      {typeof status === 'object' ? (
        <Callout tone="error">{t('restore.error', { message: status.error })}</Callout>
      ) : null}
      <Section title={t('restore.contents')}>
        <Panel>
          {Object.entries(counts).map(([table, count], index) => (
            <View
              key={table}
              style={[
                styles.row,
                index > 0 && { borderTopColor: colors.dividerSoft, borderTopWidth: 1 },
              ]}
            >
              <AppText variant="body" tone="secondary" style={styles.flex}>
                {t(`restore.table_${table}` as 'restore.table_profile')}
              </AppText>
              <AppText variant="body" tabular>
                {formatNumber(count)}
              </AppText>
            </View>
          ))}
        </Panel>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space[3],
    paddingVertical: space[2],
  },
  flex: {
    flex: 1,
  },
});
