import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DEFAULT_RATES, WEIGHT_RANGE_KG, type GoalType, type ProfileInput } from '@/calc';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen, Section } from '@/components/screen';
import { Bezel } from '@/components/surfaces';
import { TextField } from '@/components/text-field';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import {
  addGoal,
  addWeight,
  getCurrentGoal,
  getLatestWeight,
  getProfile,
} from '@/db/user-repository';

import { GoalChoice } from './form-sections';
import { buildGoal, configFromGoal, keptTdee } from './goal-builder';
import { GoalBlocked, GoalExplanation, GoalHero, MacroStats } from './goal-display';
import { viewFromBuilt } from './goal-view';
import { parseDecimal } from './profile-form';

/** Change the goal or its rate. Saving adds a new row; the previous goal stays in the history. */
export function GoalEditScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const today = useMemo(() => localDate(new Date()), []);
  // Nothing else writes while this screen is open, so one synchronous read is enough.
  const [initial] = useState(() => ({
    profile: getProfile(userDb),
    weight: getLatestWeight(userDb),
    goal: getCurrentGoal(userDb),
  }));
  const current = initial.goal ? configFromGoal(initial.goal) : null;
  const [goal, setGoal] = useState<{ type: GoalType; ratePct: number | null }>(
    current?.goal ?? { type: 'maintenance', ratePct: null },
  );
  const [weightText, setWeightText] = useState(
    initial.weight ? String(initial.weight.weightKg) : '',
  );

  if (!initial.profile || !initial.weight || !current) {
    return null;
  }
  const weightKg = parseDecimal(weightText);
  const weightValid =
    weightKg !== null && weightKg >= WEIGHT_RANGE_KG.min && weightKg <= WEIGHT_RANGE_KG.max;

  const profile: ProfileInput = {
    sex: initial.profile.sex,
    birthDate: initial.profile.birthDate,
    heightCm: initial.profile.heightCm,
    bodyFatPct: initial.profile.bodyFatPct,
    activityLevel: initial.profile.activityLevel,
    weightKg: weightValid ? weightKg : initial.weight.weightKg,
  };
  // A new goal type or rate keeps an accepted adaptive expenditure (F7-4).
  const built = buildGoal(
    profile,
    goal,
    current.macros,
    today,
    initial.goal ? keptTdee(initial.goal) : {},
  );
  const view = built.status === 'ok' ? viewFromBuilt(built, profile) : null;

  function save() {
    if (built.status !== 'ok' || !weightValid || !initial.weight) return;
    if (weightKg !== initial.weight.weightKg) {
      addWeight(userDb, appEnv, { date: today, weightKg });
    }
    addGoal(userDb, appEnv, built.data);
    router.back();
  }

  return (
    <Screen
      title={t('goalEdit.title')}
      titleSize="display"
      withBackHeader
      footer={
        <Button
          label={t('goalEdit.save')}
          onPress={save}
          disabled={built.status !== 'ok' || !weightValid}
          disabledReason={
            weightValid ? t('goalEdit.blockedReason') : t('profileForm.errors.weight')
          }
        />
      }
    >
      <GoalChoice
        goalType={goal.type}
        ratePct={goal.ratePct}
        weightKg={profile.weightKg}
        onChange={setGoal}
      />
      <TextField
        label={t('goalEdit.weight')}
        unit="kg"
        value={weightText}
        onChangeText={setWeightText}
        keyboardType="decimal-pad"
        hint={t('goalEdit.weightHint')}
        error={weightValid ? undefined : t('profileForm.errors.weight')}
      />
      {built.status === 'blocked' ? (
        <GoalBlocked
          reason={built.result.reason}
          bmi={built.result.energy.bmi}
          allowedGoals={built.result.allowedGoals}
          onChoose={(type) => setGoal({ type, ratePct: DEFAULT_RATES[type] ?? null })}
        />
      ) : view !== null ? (
        <>
          <Bezel>
            <GoalHero view={view} />
            <MacroStats view={view} />
          </Bezel>
          <Section title={t('result.howTitle')}>
            <GoalExplanation view={view} />
          </Section>
        </>
      ) : built.status === 'invalid_macros' ? (
        <Callout tone="error">{t(`macros.errors.${built.reason}`)}</Callout>
      ) : null}
    </Screen>
  );
}
