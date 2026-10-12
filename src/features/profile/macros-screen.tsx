import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { KCAL_PER_G, PROTEIN_G_PER_KG, referenceWeight, type ProfileInput } from '@/calc';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { Panel } from '@/components/surfaces';
import { TextField } from '@/components/text-field';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import { addGoal, getCurrentGoal, getLatestWeight, getProfile } from '@/db/user-repository';
import { formatKcal, formatNumber } from '@/i18n/format';
import { space } from '@/theme';

import { buildGoal, configFromGoal, keptTdee, type MacroConfig } from './goal-builder';
import { MacroStats } from './goal-display';
import { viewFromBuilt } from './goal-view';
import { parseDecimal } from './profile-form';

type Mode = MacroConfig['mode'];

/** The three ways to split the target (docs/03 §7): automatic, percentages and grams. */
export function MacrosScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const today = useMemo(() => localDate(new Date()), []);
  const [initial] = useState(() => ({
    profile: getProfile(userDb),
    weight: getLatestWeight(userDb),
    goal: getCurrentGoal(userDb),
  }));
  const goal = initial.goal;
  const [mode, setMode] = useState<Mode>(goal?.macroMode ?? 'auto');
  const [texts, setTexts] = useState(() => initialTexts(goal));

  if (!initial.profile || !initial.weight || !goal) {
    return null;
  }
  const profile: ProfileInput = {
    sex: initial.profile.sex,
    birthDate: initial.profile.birthDate,
    heightCm: initial.profile.heightCm,
    bodyFatPct: initial.profile.bodyFatPct,
    activityLevel: initial.profile.activityLevel,
    weightKg: initial.weight.weightKg,
  };

  const read = (key: keyof typeof texts) => parseDecimal(texts[key]);
  const numberError = (key: keyof typeof texts) =>
    read(key) === null ? t('macros.errors.number') : undefined;
  const config: MacroConfig | null =
    mode === 'auto'
      ? read('proteinGPerKg') === null
        ? null
        : { mode, proteinGPerKg: read('proteinGPerKg') }
      : mode === 'percent'
        ? [read('proteinPct'), read('fatPct'), read('carbsPct')].includes(null)
          ? null
          : {
              mode,
              proteinPct: read('proteinPct') as number,
              fatPct: read('fatPct') as number,
              carbsPct: read('carbsPct') as number,
            }
        : [read('proteinG'), read('fatG'), read('carbsG')].includes(null)
          ? null
          : {
              mode,
              proteinG: read('proteinG') as number,
              fatG: read('fatG') as number,
              carbsG: read('carbsG') as number,
            };

  // Changing the macros keeps the goal's expenditure, adaptive or not (F7-4).
  const built = config
    ? buildGoal(profile, configFromGoal(goal).goal, config, today, keptTdee(goal))
    : null;
  const target = built && built.status !== 'blocked' ? built.result.targetKcal : goal.targetKcal;
  const field = (key: keyof typeof texts, label: string, unit: string) => (
    <TextField
      label={label}
      unit={unit}
      value={texts[key]}
      onChangeText={(value) => setTexts({ ...texts, [key]: value })}
      keyboardType="decimal-pad"
      error={numberError(key)}
    />
  );
  // Energy of the macros as configured; in manual mode it can differ from the target.
  const macrosKcal =
    built?.status === 'ok'
      ? KCAL_PER_G.protein * built.macros.proteinG +
        KCAL_PER_G.fat * built.macros.fatG +
        KCAL_PER_G.carbs * built.macros.carbsG
      : 0;
  const percentSum = (read('proteinPct') ?? 0) + (read('fatPct') ?? 0) + (read('carbsPct') ?? 0);

  return (
    <Screen
      title={t('macros.title')}
      titleSize="display"
      withBackHeader
      footer={
        <Button
          label={t('macros.save')}
          disabled={built?.status !== 'ok'}
          disabledReason={
            built?.status === 'invalid_macros'
              ? t(`macros.errors.${built.reason}`)
              : t('macros.errors.number')
          }
          onPress={() => {
            if (built?.status !== 'ok') return;
            addGoal(userDb, appEnv, built.data);
            router.back();
          }}
        />
      }
    >
      <View style={styles.group}>
        <AppText variant="label">{t('macros.mode')}</AppText>
        <SegmentedControl
          accessibilityLabel={t('macros.mode')}
          options={[
            { value: 'auto', label: t('macros.auto') },
            { value: 'percent', label: t('macros.percent') },
            { value: 'manual', label: t('macros.manual') },
          ]}
          value={mode}
          onChange={setMode}
        />
      </View>

      {mode === 'auto' ? (
        <View style={styles.group}>
          <AppText variant="footnote" tone="secondary" tabular>
            {t('macros.autoHint', {
              weight: formatNumber(referenceWeight(profile.weightKg, profile.heightCm), 1),
            })}
          </AppText>
          {field('proteinGPerKg', t('macros.proteinPerKg'), 'g/kg')}
          <AppText variant="footnote" tone="muted">
            {t('macros.proteinPerKgHint')}
          </AppText>
        </View>
      ) : mode === 'percent' ? (
        <View style={styles.group}>
          <AppText variant="footnote" tone="secondary" tabular>
            {t('macros.percentHint', {
              kcal: formatKcal(target),
              sum: formatNumber(percentSum, 1),
            })}
          </AppText>
          <View style={styles.row}>
            {field('proteinPct', t('result.protein'), '%')}
            {field('fatPct', t('result.fat'), '%')}
            {field('carbsPct', t('result.carbs'), '%')}
          </View>
        </View>
      ) : (
        <View style={styles.group}>
          <AppText variant="footnote" tone="secondary">
            {t('macros.manualHint')}
          </AppText>
          <View style={styles.row}>
            {field('proteinG', t('result.protein'), 'g')}
            {field('fatG', t('result.fat'), 'g')}
            {field('carbsG', t('result.carbs'), 'g')}
          </View>
        </View>
      )}

      {built?.status === 'invalid_macros' ? (
        <Callout tone="error">{t(`macros.errors.${built.reason}`)}</Callout>
      ) : null}
      {built?.status === 'ok' ? (
        <Panel>
          <MacroStats view={viewFromBuilt(built, profile)} />
          {mode === 'manual' ? (
            <AppText variant="footnote" tone="secondary" tabular>
              {t('macros.difference', {
                macros: formatKcal(macrosKcal),
                difference: formatSigned(macrosKcal - target),
              })}
            </AppText>
          ) : null}
        </Panel>
      ) : null}
    </Screen>
  );
}

function formatSigned(value: number): string {
  const rounded = formatKcal(Math.abs(value));
  if (rounded === '0') return '0';
  return `${value > 0 ? '+' : '−'}${rounded}`;
}

/** Start each mode from the current goal: its own settings, or its grams converted. */
function initialTexts(goal: ReturnType<typeof getCurrentGoal>) {
  if (!goal) {
    return {
      proteinGPerKg: '',
      proteinPct: '',
      fatPct: '',
      carbsPct: '',
      proteinG: '',
      fatG: '',
      carbsG: '',
    };
  }
  const share = (grams: number, kcalPerGram: number) =>
    Math.round(((grams * kcalPerGram) / goal.targetKcal) * 100);
  const proteinPct = goal.proteinPct ?? share(goal.proteinG, KCAL_PER_G.protein);
  const fatPct = goal.fatPct ?? share(goal.fatG, KCAL_PER_G.fat);
  return {
    proteinGPerKg: String(goal.proteinGPerKg ?? PROTEIN_G_PER_KG[goal.goalType]),
    proteinPct: String(proteinPct),
    fatPct: String(fatPct),
    carbsPct: String(goal.carbsPct ?? 100 - proteinPct - fatPct),
    proteinG: String(Math.round(goal.proteinG)),
    fatG: String(Math.round(goal.fatG)),
    carbsG: String(Math.round(goal.carbsG)),
  };
}

const styles = StyleSheet.create({
  group: {
    gap: space[2],
  },
  row: {
    flexDirection: 'row',
    gap: space[3],
  },
});
