import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { IconButton } from '@/components/icon-button';
import { SettingsIcon } from '@/components/icons';
import { Screen, Section } from '@/components/screen';
import { Bezel } from '@/components/surfaces';
import { formatLocalDate, formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import { GoalExplanation, GoalHero, MacroStats } from './goal-display';
import { viewFromGoal } from './goal-view';
import { useUserData } from './use-user-data';

/** "Perfil y objetivos": the current goal, how it was calculated and the settings around it. */
export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { loaded, profile, goal, previousGoalCount } = useUserData();

  if (!loaded) {
    return null;
  }
  if (profile === undefined || goal === undefined) {
    return <Redirect href="/onboarding" />;
  }
  const view = viewFromGoal(goal);

  return (
    <Screen
      withTabBar
      title={t('profile.title')}
      subtitle={t('profile.subtitle')}
      headerEnd={
        <IconButton
          label={t('settings.open')}
          icon={<SettingsIcon color={colors.text} size={20} />}
          onPress={() => router.push('/settings')}
        />
      }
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  protagonist: {
    gap: space[3],
  },
});
