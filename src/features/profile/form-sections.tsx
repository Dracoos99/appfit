import { Controller, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  ACTIVITY_FACTORS,
  DEFAULT_RATES,
  GOAL_RATES,
  type ActivityLevel,
  type GoalType,
} from '@/calc';
import { AppText } from '@/components/app-text';
import { ChoiceList } from '@/components/choice-list';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { formatNumber } from '@/i18n/format';
import { space } from '@/theme';

import type { PersonalData, PersonalDataForm } from './profile-form';

/** Translates a zod message, which is a key of profileForm.errors. */
function useErrorText() {
  const { t } = useTranslation();
  return (message?: string) => (message ? t(message as 'profileForm.errors.height') : undefined);
}

const BIRTH_FIELDS = [
  { name: 'birthDay', label: 'profileForm.day', maxLength: 2 },
  { name: 'birthMonth', label: 'profileForm.month', maxLength: 2 },
  { name: 'birthYear', label: 'profileForm.year', maxLength: 4 },
] as const;

export function PersonalDataFields({
  control,
}: {
  control: Control<PersonalDataForm, unknown, PersonalData>;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();

  return (
    <View style={styles.group}>
      <Controller
        control={control}
        name="sex"
        render={({ field }) => (
          <View style={styles.field}>
            <AppText variant="label">{t('profileForm.sex')}</AppText>
            <SegmentedControl
              accessibilityLabel={t('profileForm.sex')}
              options={[
                { value: 'female', label: t('profileForm.female') },
                { value: 'male', label: t('profileForm.male') },
              ]}
              value={field.value}
              onChange={field.onChange}
            />
            <AppText variant="footnote" tone="muted">
              {t('profileForm.sexHint')}
            </AppText>
          </View>
        )}
      />

      <View style={styles.field}>
        <AppText variant="label">{t('profileForm.birthDate')}</AppText>
        <View style={styles.row}>
          {BIRTH_FIELDS.map(({ name, label, maxLength }) => (
            <Controller
              key={name}
              control={control}
              name={name}
              render={({ field }) => (
                <TextField
                  label={t(label)}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="number-pad"
                  maxLength={maxLength}
                />
              )}
            />
          ))}
        </View>
        <Controller
          control={control}
          name="birthDay"
          render={({ fieldState }) =>
            fieldState.error ? (
              <AppText variant="footnote" tone="red">
                {errorText(fieldState.error.message)}
              </AppText>
            ) : (
              <></>
            )
          }
        />
      </View>

      <View style={styles.row}>
        <Controller
          control={control}
          name="heightCm"
          render={({ field, fieldState }) => (
            <TextField
              label={t('profileForm.height')}
              unit="cm"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="decimal-pad"
              error={errorText(fieldState.error?.message)}
            />
          )}
        />
        <Controller
          control={control}
          name="weightKg"
          render={({ field, fieldState }) => (
            <TextField
              label={t('profileForm.weight')}
              unit="kg"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="decimal-pad"
              error={errorText(fieldState.error?.message)}
            />
          )}
        />
      </View>
      <AppText variant="footnote" tone="muted">
        {t('common.decimalHint')}
      </AppText>

      <Controller
        control={control}
        name="bodyFatPct"
        render={({ field, fieldState }) => (
          <TextField
            label={t('profileForm.bodyFat')}
            unit="%"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="decimal-pad"
            hint={t('profileForm.bodyFatHint')}
            error={errorText(fieldState.error?.message)}
          />
        )}
      />
    </View>
  );
}

const ACTIVITY_LEVELS = Object.keys(ACTIVITY_FACTORS) as ActivityLevel[];

export function ActivityChoice({
  value,
  onChange,
}: {
  value: ActivityLevel | null;
  onChange: (level: ActivityLevel) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.group}>
      <AppText variant="footnote" tone="secondary">
        {t('activity.hint')}
      </AppText>
      <ChoiceList
        accessibilityLabel={t('activity.label')}
        choices={ACTIVITY_LEVELS.map((level) => ({
          value: level,
          title: t(`activity.${level}`),
          description: t(`activity.${level}Description`),
        }))}
        value={value}
        onChange={onChange}
      />
    </View>
  );
}

const GOAL_TYPES: GoalType[] = ['deficit', 'maintenance', 'surplus', 'recomposition'];

/** Goal type and, for a deficit or a surplus, its weekly rate. */
export function GoalChoice({
  goalType,
  ratePct,
  weightKg,
  onChange,
}: {
  goalType: GoalType;
  ratePct: number | null;
  weightKg: number | null;
  onChange: (goal: { type: GoalType; ratePct: number | null }) => void;
}) {
  const { t } = useTranslation();
  const rates = GOAL_RATES[goalType];
  return (
    <View style={styles.group}>
      <ChoiceList
        accessibilityLabel={t('goal.label')}
        choices={GOAL_TYPES.map((type) => ({
          value: type,
          title: t(`goal.${type}`),
          description: t(`goal.${type}Description`),
        }))}
        value={goalType}
        onChange={(type) => onChange({ type, ratePct: DEFAULT_RATES[type] ?? null })}
      />
      {rates.length > 0 ? (
        <View style={styles.field}>
          <AppText variant="label">{t('goal.rate')}</AppText>
          <SegmentedControl
            accessibilityLabel={t('goal.rate')}
            options={rates.map((rate) => ({
              value: String(rate),
              label: t('common.percent', { value: formatNumber(rate, 2) }),
            }))}
            value={ratePct === null ? null : String(ratePct)}
            onChange={(value) => onChange({ type: goalType, ratePct: Number(value) })}
          />
          {ratePct !== null && weightKg !== null ? (
            <AppText variant="footnote" tone="muted" tabular>
              {t('goal.rateHint', {
                // Weekly kg at the requested rate, before any safety limit.
                kg: formatNumber((weightKg * ratePct) / 100, 2),
              })}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: space[4],
  },
  field: {
    gap: space[2],
  },
  row: {
    flexDirection: 'row',
    gap: space[3],
  },
});
