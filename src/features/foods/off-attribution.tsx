import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { space } from '@/theme';

const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1-0/';

/** The ODbL attribution wherever Open Food Facts data is shown (docs/02 §7). */
export function OffAttribution() {
  const { t } = useTranslation();
  return (
    <View style={styles.attribution}>
      <AppText variant="footnote" tone="muted">
        {t('food.offAttribution')}{' '}
        <AppText
          variant="footnote"
          tone="accent"
          accessibilityRole="link"
          onPress={() => Linking.openURL(ODBL_URL)}
        >
          {t('food.offLink')}
        </AppText>
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  attribution: {
    paddingTop: space[3],
  },
});
