import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { DEFAULT_RATES, type ActivityLevel, type GoalType, type ProfileInput } from '@/calc';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen, Section } from '@/components/screen';
import { Bezel } from '@/components/surfaces';
import { appEnv, userDb } from '@/db/user-db';
import { saveOnboarding } from '@/db/user-repository';
import { localDate } from '@/db/time';
import { space } from '@/theme';

import { ActivityChoice, GoalChoice, PersonalDataFields } from './form-sections';
import { buildGoal } from './goal-builder';
import { GoalBlocked, GoalExplanation, GoalHero, MacroStats } from './goal-display';
import { viewFromBuilt } from './goal-view';
import {
  makePersonalDataSchema,
  parseDecimal,
  type PersonalData,
  type PersonalDataForm,
} from './profile-form';

const STEPS = 4; // data, activity, goal, result (the disclaimer is step 0)

/** First run: disclaimer, personal data, activity, goal and rate, and the explained result. */
export function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const today = useMemo(() => localDate(new Date()), []);
  const [step, setStep] = useState(0);
  const [personal, setPersonal] = useState<PersonalData | null>(null);
  const [activity, setActivity] = useState<ActivityLevel | null>(null);
  const [goal, setGoal] = useState<{ type: GoalType; ratePct: number | null }>({
    type: 'deficit',
    ratePct: DEFAULT_RATES.deficit ?? null,
  });
  const [saveError, setSaveError] = useState<string | null>(null);

  const form = useForm<PersonalDataForm, unknown, PersonalData>({
    resolver: zodResolver(makePersonalDataSchema(today)),
    mode: 'onTouched',
    defaultValues: {
      sex: 'female',
      birthDay: '',
      birthMonth: '',
      birthYear: '',
      heightCm: '',
      weightKg: '',
      bodyFatPct: '',
    },
  });

  const back = (
    <Button variant="ghost" label={t('common.back')} onPress={() => setStep(step - 1)} />
  );
  const stepLabel = step > 0 ? t('onboarding.step', { current: step, total: STEPS }) : undefined;

  if (step === 0) {
    return (
      <Screen
        title={t('disclaimer.title')}
        footer={<Button label={t('onboarding.start')} onPress={() => setStep(1)} />}
      >
        <View style={styles.texts}>
          <AppText>{t('disclaimer.estimates')}</AppText>
          <AppText>{t('disclaimer.adults')}</AppText>
        </View>
        <Callout tone="warn">{t('disclaimer.outOfScope')}</Callout>
      </Screen>
    );
  }

  if (step === 1) {
    return (
      <Screen
        title={t('profileForm.title')}
        subtitle={stepLabel}
        footer={
          <>
            <Button
              label={t('common.continue')}
              onPress={form.handleSubmit((data) => {
                setPersonal(data);
                setStep(2);
              })}
            />
            {back}
          </>
        }
      >
        <PersonalDataFields control={form.control} />
      </Screen>
    );
  }

  if (step === 2) {
    return (
      <Screen
        title={t('activity.title')}
        subtitle={stepLabel}
        footer={
          <>
            <Button
              label={t('common.continue')}
              disabled={activity === null}
              disabledReason={t('activity.chooseReason')}
              onPress={() => setStep(3)}
            />
            {back}
          </>
        }
      >
        <ActivityChoice value={activity} onChange={setActivity} />
      </Screen>
    );
  }

  if (step === 3) {
    return (
      <Screen
        title={t('goal.title')}
        subtitle={stepLabel}
        footer={
          <>
            <Button label={t('onboarding.seeResult')} onPress={() => setStep(4)} />
            {back}
          </>
        }
      >
        <GoalChoice
          goalType={goal.type}
          ratePct={goal.ratePct}
          weightKg={personal?.weightKg ?? parseDecimal(form.getValues('weightKg'))}
          onChange={setGoal}
        />
      </Screen>
    );
  }

  // Step 4: the result, explained, before saving anything. Steps 1 and 2 set both values.
  if (personal === null || activity === null) {
    return null;
  }
  const profile: ProfileInput = { ...personal, activityLevel: activity };
  const built = buildGoal(profile, goal, { mode: 'auto', proteinGPerKg: null }, today);
  const view = built.status === 'ok' ? viewFromBuilt(built, profile) : null;

  function save() {
    if (built.status !== 'ok' || personal === null || activity === null) return;
    try {
      saveOnboarding(userDb, appEnv, {
        profile: {
          sex: personal.sex,
          birthDate: personal.birthDate,
          heightCm: personal.heightCm,
          bodyFatPct: personal.bodyFatPct,
          activityLevel: activity,
        },
        weight: { date: today, weightKg: personal.weightKg },
        goal: built.data,
      });
      router.replace('/profile');
    } catch (error) {
      setSaveError(String(error));
    }
  }

  return (
    <Screen
      title={t('result.title')}
      subtitle={stepLabel}
      footer={
        <>
          <Button
            label={t('onboarding.save')}
            onPress={save}
            disabled={built.status !== 'ok'}
            disabledReason={t('goalEdit.blockedReason')}
          />
          {back}
        </>
      }
    >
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
          <Callout tone="info">{t('disclaimer.short')}</Callout>
        </>
      ) : null}
      {saveError ? (
        <Callout tone="error">{t('onboarding.saveError', { message: saveError })}</Callout>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  texts: {
    gap: space[3],
  },
});
