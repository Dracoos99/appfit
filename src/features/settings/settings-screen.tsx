import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen, Section } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { appEnv, userDb } from '@/db/user-db';
import { setSetting, type Appearance } from '@/db/user-repository';
import { useAppearance } from '@/theme/appearance';

/** "Ajustes" (docs/04, screens of version 1.0): appearance and "Acerca de". */
export function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const appearance = useAppearance((state) => state.preference);
  const setAppearance = useAppearance((state) => state.setPreference);

  function changeAppearance(value: Appearance) {
    setSetting(userDb, appEnv, 'appearance', value);
    setAppearance(value);
  }

  return (
    <Screen withBackHeader title={t('settings.title')} titleSize="display">
      <Section title={t('settings.appearance')}>
        <SegmentedControl
          accessibilityLabel={t('settings.appearance')}
          options={[
            { value: 'automatic', label: t('settings.appearanceAutomatic') },
            { value: 'light', label: t('settings.appearanceLight') },
            { value: 'dark', label: t('settings.appearanceDark') },
          ]}
          value={appearance}
          onChange={changeAppearance}
        />
        <AppText variant="footnote" tone="muted">
          {t('settings.appearanceHint')}
        </AppText>
      </Section>
      <Section title={t('settings.aboutTitle')}>
        <Button
          variant="secondary"
          label={t('settings.about')}
          onPress={() => router.push('/about')}
        />
      </Section>
    </Screen>
  );
}
