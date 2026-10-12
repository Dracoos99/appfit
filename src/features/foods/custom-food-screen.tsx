import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Section, Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { createCustomFood } from '@/db/diary-repository';
import { appEnv, userDb } from '@/db/user-db';
import { useDiaryDay } from '@/features/diary/diary-day';
import { dateParam, mealParam } from '@/features/diary/route-params';

import {
  CUSTOM_FOOD_NUTRIENTS,
  customFoodSchema,
  type CustomFoodForm,
  type CustomFoodValues,
} from './custom-food-form';

const UNITS = {
  energyKcal: 'kcal',
  proteinG: 'g',
  fatG: 'g',
  carbsTotalG: 'g',
  fiberG: 'g',
  sugarsG: 'g',
  satFatG: 'g',
  sodiumMg: 'mg',
} as const;

const EMPTY_FORM: CustomFoodForm = {
  name: '',
  brand: '',
  barcode: '',
  per: '100g',
  servingUnit: 'g',
  servingAmount: '',
  noLabel: false,
  linked: null,
  energyKcal: '',
  proteinG: '',
  fatG: '',
  carbsTotalG: '',
  fiberG: '',
  sugarsG: '',
  satFatG: '',
  sodiumMg: '',
};

/** A food the catalog does not have, copied from its label; it opens ready to add. */
export function CustomFoodScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');
  const errorText = (message?: string) =>
    message ? t(message as 'customFood.nameError') : undefined;

  const form = useForm<CustomFoodForm, unknown, CustomFoodValues>({
    resolver: zodResolver(customFoodSchema()),
    mode: 'onTouched',
    defaultValues: EMPTY_FORM,
  });
  const per = useWatch({ control: form.control, name: 'per' });

  const save = form.handleSubmit((data) => {
    const id = createCustomFood(userDb, appEnv, data);
    router.replace({ pathname: '/food', params: { origin: 'custom', key: id, date, meal } });
  });

  return (
    <Screen
      withBackHeader
      title={t('customFood.title')}
      titleSize="display"
      subtitle={t('customFood.hint')}
      footer={<Button label={t('customFood.save')} onPress={save} />}
    >
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            label={t('customFood.name')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errorText(fieldState.error?.message)}
          />
        )}
      />
      <Controller
        control={form.control}
        name="brand"
        render={({ field }) => (
          <TextField
            label={t('customFood.brand')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />
      <Section title={t('customFood.basis')}>
        <Controller
          control={form.control}
          name="per"
          render={({ field }) => (
            <SegmentedControl
              accessibilityLabel={t('customFood.basis')}
              options={[
                { value: '100g', label: t('customFood.per100g') },
                { value: '100ml', label: t('customFood.per100ml') },
              ]}
              value={field.value}
              onChange={(value) => {
                field.onChange(value);
                // The 100 g limit depends on the basis: check the values again.
                if (form.formState.isSubmitted) form.trigger();
              }}
            />
          )}
        />
      </Section>
      <Section title={t(per === '100ml' ? 'food.per100ml' : 'food.per100g')}>
        {CUSTOM_FOOD_NUTRIENTS.map((key) => (
          <Controller
            key={key}
            control={form.control}
            name={key}
            render={({ field, fieldState }) => (
              <TextField
                label={t(`nutrients.${key}`)}
                unit={UNITS[key]}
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
      </Section>
    </Screen>
  );
}
