import { zodResolver } from '@hookform/resolvers/zod';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View, StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Section, Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { Well } from '@/components/surfaces';
import { SwitchRow } from '@/components/switch-row';
import { TextField } from '@/components/text-field';
import { createCustomFood, findCustomFoodByBarcode } from '@/db/diary-repository';
import { appEnv, userDb } from '@/db/user-db';
import { useDiaryDay } from '@/features/diary/diary-day';
import { dateParam, mealParam } from '@/features/diary/route-params';
import { barcodeCandidates, cleanBarcode } from '@/features/scanner/barcode';
import { space } from '@/theme';

import {
  CUSTOM_FOOD_NUTRIENTS,
  customFoodSchema,
  type CustomFoodForm,
  type CustomFoodValues,
} from './custom-food-form';
import { useLinkFood } from './link-food-store';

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

/** Another own product with the same code, under any of its forms. */
const isBarcodeTaken = (code: string) =>
  findCustomFoodByBarcode(userDb, barcodeCandidates(code)) !== undefined;

/**
 * A food or product the catalog does not have, from its label: values per 100 g, per 100 ml
 * or per serving, an optional barcode, or a link to a generic food when the package has no
 * nutrition label (docs/02 §4). It opens ready to add.
 */
export function CustomFoodScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string; meal?: string; barcode?: string }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');
  const scanned = params.barcode ? cleanBarcode(params.barcode) : '';
  const errorText = (message?: string) =>
    message ? t(message as 'customFood.nameError') : undefined;

  const resolver = useMemo(() => zodResolver(customFoodSchema(isBarcodeTaken)), []);
  const form = useForm<CustomFoodForm, unknown, CustomFoodValues>({
    resolver,
    mode: 'onTouched',
    defaultValues: { ...EMPTY_FORM, barcode: scanned },
  });
  const [per, servingUnit, noLabel, linked] = useWatch({
    control: form.control,
    name: ['per', 'servingUnit', 'noLabel', 'linked'],
  });
  const revalidate = () => {
    if (form.formState.isSubmitted) form.trigger();
  };

  // The generic food chosen in /link-food comes back through its store.
  useFocusEffect(
    useCallback(() => {
      const food = useLinkFood.getState().take();
      if (food) {
        form.setValue('linked', food, { shouldValidate: form.formState.isSubmitted });
      }
    }, [form]),
  );

  const save = form.handleSubmit((data) => {
    const id = createCustomFood(userDb, appEnv, data);
    router.replace({ pathname: '/food', params: { origin: 'custom', key: id, date, meal } });
  });

  const servingInMl = per === '100ml' || (per === 'serving' && servingUnit === 'ml');

  return (
    <Screen
      withBackHeader
      title={t(scanned ? 'customFood.titleProduct' : 'customFood.title')}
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
      <Controller
        control={form.control}
        name="barcode"
        render={({ field, fieldState }) => (
          <TextField
            label={t('customFood.barcode')}
            hint={t('customFood.barcodeHint')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="number-pad"
            error={errorText(fieldState.error?.message)}
          />
        )}
      />
      <Controller
        control={form.control}
        name="noLabel"
        render={({ field }) => (
          <SwitchRow
            label={t('customFood.noLabel')}
            hint={t('customFood.noLabelHint')}
            value={field.value}
            onChange={(value) => {
              field.onChange(value);
              revalidate();
            }}
          />
        )}
      />
      {noLabel ? (
        <Section title={t('customFood.linkedTitle')}>
          {linked ? (
            <Well>
              <AppText variant="label">{linked.name}</AppText>
              <AppText variant="footnote" tone="secondary">
                {t('customFood.linkedNote')}
              </AppText>
            </Well>
          ) : null}
          <Button
            variant="secondary"
            label={t(linked ? 'customFood.changeLinked' : 'customFood.chooseLinked')}
            onPress={() => router.push('/link-food')}
          />
          {form.formState.errors.linked ? (
            <AppText variant="footnote" tone="red">
              {errorText(form.formState.errors.linked.message)}
            </AppText>
          ) : null}
        </Section>
      ) : (
        <>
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
                    { value: 'serving', label: t('customFood.perServing') },
                  ]}
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    // The 100 g limit and the serving depend on this: check them again.
                    revalidate();
                  }}
                />
              )}
            />
            {per === 'serving' ? (
              <Controller
                control={form.control}
                name="servingUnit"
                render={({ field }) => (
                  <SegmentedControl
                    accessibilityLabel={t('customFood.servingUnit')}
                    options={[
                      { value: 'g', label: t('customFood.servingGrams') },
                      { value: 'ml', label: t('customFood.servingMl') },
                    ]}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      revalidate();
                    }}
                  />
                )}
              />
            ) : null}
            <Controller
              control={form.control}
              name="servingAmount"
              render={({ field, fieldState }) => (
                <TextField
                  label={t(
                    per === 'serving' ? 'customFood.servingSize' : 'customFood.servingOptional',
                  )}
                  hint={per === 'serving' ? undefined : t('customFood.servingHint')}
                  unit={servingInMl ? 'ml' : 'g'}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="decimal-pad"
                  error={errorText(fieldState.error?.message)}
                />
              )}
            />
          </Section>
          <Section
            title={t(
              per === 'serving'
                ? 'customFood.perServingTitle'
                : per === '100ml'
                  ? 'food.per100ml'
                  : 'food.per100g',
            )}
          >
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
            <View style={styles.notes}>
              {per === 'serving' ? (
                <AppText variant="footnote" tone="muted">
                  {t('customFood.perServingNote')}
                </AppText>
              ) : null}
              <AppText variant="footnote" tone="muted">
                {t('common.decimalHint')}
              </AppText>
            </View>
          </Section>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notes: {
    gap: space[1],
  },
});
