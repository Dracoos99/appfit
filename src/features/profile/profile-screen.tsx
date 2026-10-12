import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen, Section } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { Bezel } from '@/components/surfaces';
import { appEnv, userDb } from '@/db/user-db';
import { setSetting, type Appearance } from '@/db/user-repository';
import { formatLocalDate, formatNumber } from '@/i18n/format';
import { space } from '@/theme';
import { useAppearance } from '@/theme/appearance';

import { GoalExplanation, GoalHero, MacroStats } from './goal-display';
import { viewFromGoal } from './goal-view';
import { useUserData } from './use-user-data';

/** "Perfil y objetivos": the current goal, how it was calculated and the settings around it. */
export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { loaded, profile, goal, previousGoalCount } = useUserData();
  const appearance = useAppearance((state) => state.preference);
  const setAppearance = useAppearance((state) => state.setPreference);

  if (!loaded) {
    return null;
  }
  if (profile === undefined || goal === undefined) {
    return <Redirect href="/onboarding" />;
  }
  const view = viewFromGoal(goal);

  function changeAppearance(value: Appearance) {
    setSetting(userDb, appEnv, 'appearance', value);
    setAppearance(value);
  }

  return (
    <Screen
      title={t('profile.title')}
      subtitle={t('profile.subtitle')}
      footer={
        <>
          <Button
            variant="secondary"
            label={t('profile.adjustMacros')}
            onPress={() => router.push('/macros')}
          />
          <Button
            variant="secondary"
            label={t('profile.editData')}
            onPress={() => router.push('/edit-profile')}
          />
          <Button
            variant="ghost"
            label={t('profile.searchFoods')}
            onPress={() => router.push('/search')}
          />
        </>
      }
    >
      <View style={styles.protagonist}>
        <Bezel>
          <GoalHero view={view} />
          <MacroStats view={view} />
        </Bezel>
        <AppText variant="footnote" tone="muted" tabular>
          {t('profile.goalSince', { date: formatLocalDate(goal.startDate) })}.{' '}
          {t('profile.weight', {
            weight: formatNumber(goal.inputWeightKg, 1),
            height: formatNumber(goal.inputHeightCm, 1),
          })}
        </AppText>
        <Button label={t('profile.changeGoal')} onPress={() => router.push('/goal')} />
      </View>

      <Section title={t('result.howTitle')}>
        <GoalExplanation view={view} />
        {previousGoalCount > 0 ? (
          <AppText variant="footnote" tone="muted">
            {t('profile.history', { count: previousGoalCount })}
          </AppText>
        ) : null}
      </Section>

      <Callout tone="info">{t('disclaimer.estimates')}</Callout>

      <Section title={t('profile.appearance')}>
        <SegmentedControl
          accessibilityLabel={t('profile.appearance')}
          options={[
            { value: 'automatic', label: t('profile.appearanceAutomatic') },
            { value: 'light', label: t('profile.appearanceLight') },
            { value: 'dark', label: t('profile.appearanceDark') },
          ]}
          value={appearance}
          onChange={changeAppearance}
        />
        <AppText variant="footnote" tone="muted">
          {t('profile.appearanceHint')}
        </AppText>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  protagonist: {
    gap: space[3],
  },
});
