import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Screen, Section } from '@/components/screen';
import { Panel } from '@/components/surfaces';
import { useCatalogDb, useOffDb } from '@/db/bundled-databases-provider';
import { OCTAGON_RULES_VERIFIED } from '@/features/foods/octagon-rules';
import { formatLocalDate } from '@/i18n/format';
import { space } from '@/theme';

import { APP_VERSION } from './app-version';
import { ODBL_URL, OFF_URL, readAttributions, type Attributions } from './attributions';

/** Version, the notice that the app gives estimates, and the attribution of every source. */
export function AboutScreen() {
  const { t } = useTranslation();
  const catalog = useCatalogDb();
  const off = useOffDb();
  const [attributions, setAttributions] = useState<Attributions | null>(null);

  useEffect(() => {
    let cancelled = false;
    readAttributions(catalog, off).then((read) => {
      if (!cancelled) setAttributions(read);
    });
    return () => {
      cancelled = true;
    };
  }, [catalog, off]);

  const link = (label: string, url: string) => (
    <Button variant="ghost" label={label} onPress={() => Linking.openURL(url)} />
  );

  return (
    <Screen
      withBackHeader
      title={t('about.title')}
      titleSize="display"
      subtitle={t('about.version', { version: APP_VERSION })}
    >
      <Callout tone="info">{t('disclaimer.estimates')}</Callout>

      {attributions ? (
        <Section title={t('about.sources')}>
          <Panel>
            <View style={styles.source}>
              <AppText variant="headline">{t('about.tpca')}</AppText>
              {attributions.tpca.text ? (
                <AppText variant="footnote" tone="secondary">
                  {attributions.tpca.text}
                </AppText>
              ) : null}
            </View>
            {link(t('about.openTpca'), attributions.tpca.url)}
          </Panel>
          <Panel>
            <View style={styles.source}>
              <AppText variant="headline">{t('about.off')}</AppText>
              {attributions.off.text ? (
                <AppText variant="footnote" tone="secondary">
                  {attributions.off.text}
                </AppText>
              ) : null}
              {attributions.off.snapshot ? (
                <AppText variant="footnote" tone="muted" tabular>
                  {t('about.offSnapshot', {
                    date: formatLocalDate(attributions.off.snapshot.slice(0, 10)),
                  })}
                </AppText>
              ) : null}
            </View>
            {link(t('about.openOff'), OFF_URL)}
            {link(t('about.openOdbl'), ODBL_URL)}
          </Panel>
        </Section>
      ) : null}

      <Section title={t('about.octagonsTitle')}>
        <AppText variant="footnote" tone="secondary">
          {t('about.octagons', { date: formatLocalDate(OCTAGON_RULES_VERIFIED) })}
        </AppText>
      </Section>

      <Section title={t('about.dataTitle')}>
        <AppText variant="footnote" tone="secondary">
          {t('about.data')}
        </AppText>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  source: {
    gap: space[2],
  },
});
