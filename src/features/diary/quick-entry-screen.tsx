import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { useUndo } from '@/components/undo-bar';
import { addEntry, removeEntry } from '@/db/diary-repository';
import { appEnv, userDb } from '@/db/user-db';

import { useDiaryDay } from './diary-day';
import { quickEntry } from './entry-from-food';
import { quickEntrySchema, type QuickEntryForm, type QuickEntryValues } from './quick-entry-form';
import { dateParam, mealParam } from './route-params';

const MACRO_FIELDS = [
  { name: 'proteinG', label: 'quickEntry.protein' },
  { name: 'fatG', label: 'quickEntry.fat' },
  { name: 'carbsTotalG', label: 'quickEntry.carbs' },
] as const;

/** Kcal and, if known, macros of something without a food: a party dessert, a set menu. */
export function QuickEntryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const showUndo = useUndo((state) => state.show);
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');
  const mealName = t(`meals.${meal}`);
  const errorText = (message?: string) =>
    message ? t(message as 'quickEntry.kcalError') : undefined;

  const form = useForm<QuickEntryForm, unknown, QuickEntryValues>({
    resolver: zodResolver(quickEntrySchema),
    mode: 'onTouched',
    defaultValues: { name: '', energyKcal: '', proteinG: '', fatG: '', carbsTotalG: '' },
  });

  const save = form.handleSubmit((values) => {
    const name = values.name ?? t('quickEntry.defaultName');
    const id = addEntry(userDb, appEnv, quickEntry({ date, meal, ...values, name }));
    useDiaryDay.getState().setDate(date);
    showUndo(t('diary.added', { name, meal: mealName }), () => removeEntry(userDb, appEnv, id));
    router.dismissTo('/today');
  });

  return (
    <Screen
      withBackHeader
      title={t('quickEntry.title')}
      titleSize="display"
      footer={<Button label={t('quickEntry.save', { meal: mealName })} onPress={save} />}
    >
      <Controller
        control={form.control}
        name="name"
        render={({ field }) => (
          <TextField
            label={t('quickEntry.description')}
            placeholder={t('quickEntry.descriptionPlaceholder')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />
      <Controller
        control={form.control}
        name="energyKcal"
        render={({ field, fieldState }) => (
          <TextField
            label={t('quickEntry.kcal')}
            unit="kcal"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="decimal-pad"
            error={errorText(fieldState.error?.message)}
          />
        )}
      />
      {MACRO_FIELDS.map(({ name, label }) => (
        <Controller
          key={name}
          control={form.control}
          name={name}
          render={({ field, fieldState }) => (
            <TextField
              label={t(label)}
              unit="g"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="decimal-pad"
              error={errorText(fieldState.error?.message)}
            />
          )}
        />
      ))}
      <AppText variant="footnote" tone="muted">
        {t('common.decimalHint')}
      </AppText>
    </Screen>
  );
}
