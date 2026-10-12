import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { LocalDate } from '@/calc/types';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useUndo } from '@/components/undo-bar';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import { addWeight, latestWeightQuery, removeWeight } from '@/db/user-repository';
import { formatLocalDate, formatNumber } from '@/i18n/format';
import { space } from '@/theme';

import { weightFormSchema } from './weight-form';

/** A local date as the Date the native picker shows (noon, so no time zone moves the day). */
function pickerDate(date: LocalDate): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

/** "Registrar peso": the day (today by default, with the native picker) and the kg. */
export function WeightScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const showUndo = useUndo((state) => state.show);
  const today = localDate(new Date());
  const latest = useLiveQuery(latestWeightQuery(userDb)).data[0];

  const [date, setDate] = useState<LocalDate>(today);
  const [weight, setWeight] = useState('');
  const [errors, setErrors] = useState<{ date?: string; weightKg?: string }>({});
  const errorText = (key?: string) => (key ? t(key as 'weight.futureError') : undefined);

  function chooseDate() {
    DateTimePickerAndroid.open({
      value: pickerDate(date),
      mode: 'date',
      maximumDate: pickerDate(today),
      onValueChange: (_event, chosen) => {
        // The picker gives a moment in the phone's time zone: its local day is the one chosen.
        setDate(localDate(chosen));
        setErrors((current) => ({ ...current, date: undefined }));
      },
    });
  }

  function save() {
    const result = weightFormSchema(today).safeParse({ date, weightKg: weight });
    if (!result.success) {
      setErrors(
        Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message])),
      );
      return;
    }
    const id = addWeight(userDb, appEnv, result.data);
    showUndo(t('weight.saved', { weight: formatNumber(result.data.weightKg, 1) }), () =>
      removeWeight(userDb, appEnv, id),
    );
    router.back();
  }

  return (
    <Screen
      withBackHeader
      title={t('weight.title')}
      titleSize="display"
      subtitle={t('weight.subtitle')}
      footer={<Button label={t('weight.save')} onPress={save} />}
    >
      <View style={styles.date}>
        <AppText variant="label">{t('weight.date')}</AppText>
        <AppText variant="body" tabular>
          {date === today
            ? t('weight.today', { date: formatLocalDate(date) })
            : formatLocalDate(date)}
        </AppText>
        <Button variant="secondary" label={t('weight.changeDate')} onPress={chooseDate} />
        {errors.date ? (
          <AppText variant="footnote" tone="red">
            {errorText(errors.date)}
          </AppText>
        ) : null}
      </View>
      <TextField
        label={t('weight.weight')}
        unit="kg"
        value={weight}
        onChangeText={(value) => {
          setWeight(value);
          setErrors((current) => ({ ...current, weightKg: undefined }));
        }}
        keyboardType="decimal-pad"
        autoFocus
        hint={
          latest
            ? t('weight.last', { weight: formatNumber(latest.weightKg, 1) })
            : t('common.decimalHint')
        }
        error={errorText(errors.weightKg)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  date: {
    gap: space[2],
  },
});
