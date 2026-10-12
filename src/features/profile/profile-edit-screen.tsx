import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { ActivityLevel } from '@/calc';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen, Section } from '@/components/screen';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import {
  addGoal,
  addWeight,
  getCurrentGoal,
  getLatestWeight,
  getProfile,
  updateProfile,
} from '@/db/user-repository';

import { ActivityChoice, PersonalDataFields } from './form-sections';
import { buildGoal, configFromGoal, keptTdee } from './goal-builder';
import { makePersonalDataSchema, type PersonalData, type PersonalDataForm } from './profile-form';

/** Edit personal data. Saving recalculates the goal with them, as a new history row. */
export function ProfileEditScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const today = useMemo(() => localDate(new Date()), []);
  const [initial] = useState(() => ({
    profile: getProfile(userDb),
    weight: getLatestWeight(userDb),
    goal: getCurrentGoal(userDb),
  }));
  const [activity, setActivity] = useState<ActivityLevel | null>(
    initial.profile?.activityLevel ?? null,
  );
  const [year, month, day] = (initial.profile?.birthDate ?? '--').split('-');

  const form = useForm<PersonalDataForm, unknown, PersonalData>({
    resolver: zodResolver(makePersonalDataSchema(today)),
    mode: 'onTouched',
    defaultValues: {
      sex: initial.profile?.sex ?? 'female',
      birthDay: day ? String(Number(day)) : '',
      birthMonth: month ? String(Number(month)) : '',
      birthYear: year ?? '',
      heightCm: initial.profile ? String(initial.profile.heightCm) : '',
      weightKg: initial.weight ? String(initial.weight.weightKg) : '',
      bodyFatPct: initial.profile?.bodyFatPct != null ? String(initial.profile.bodyFatPct) : '',
    },
  });

  if (!initial.profile || !initial.weight || !initial.goal) {
    return null;
  }

  const save = form.handleSubmit((data) => {
    if (activity === null || !initial.weight || !initial.goal) return;
    updateProfile(userDb, appEnv, {
      sex: data.sex,
      birthDate: data.birthDate,
      heightCm: data.heightCm,
      bodyFatPct: data.bodyFatPct,
      activityLevel: activity,
    });
    if (data.weightKg !== initial.weight.weightKg) {
      addWeight(userDb, appEnv, { date: today, weightKg: data.weightKg });
    }
    const current = configFromGoal(initial.goal);
    // New personal data keep an accepted adaptive expenditure (F7-4).
    const rebuilt = buildGoal(
      { ...data, activityLevel: activity },
      current.goal,
      current.macros,
      today,
      keptTdee(initial.goal),
    );
    if (rebuilt.status === 'ok') {
      addGoal(userDb, appEnv, rebuilt.data);
      router.back();
    } else if (rebuilt.status === 'blocked') {
      // The current goal is no longer allowed with these data: choose another one.
      router.replace('/goal');
    } else {
      router.replace('/macros');
    }
  });

  return (
    <Screen
      title={t('profileEdit.title')}
      titleSize="display"
      withBackHeader
      footer={<Button label={t('profileEdit.save')} onPress={save} />}
    >
      <PersonalDataFields control={form.control} />
      <Section title={t('activity.label')}>
        <ActivityChoice value={activity} onChange={setActivity} />
      </Section>
      <Callout tone="info">{t('profileEdit.recalcNote')}</Callout>
    </Screen>
  );
}
