import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { WaterIcon } from '@/components/icons';
import { Panel } from '@/components/surfaces';
import { formatNumber } from '@/i18n/format';
import { radius, space, useTheme } from '@/theme';

export const WATER_SHORTCUTS_ML = [250, 500] as const;

type Props = { totalMl: number; goalMl: number; onAdd: (ml: number) => void };

/** "750 de 2,000 ml" with a quiet bar and two shortcuts; «Deshacer» comes from the undo bar. */
export function WaterPanel({ totalMl, goalMl, onAdd }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const share = goalMl > 0 ? Math.min(1, totalMl / goalMl) : 0;

  return (
    <Panel>
      <View style={styles.header}>
        <WaterIcon color={colors.textSecondary} size={20} />
        <AppText variant="headline" accessibilityRole="header" style={styles.flex}>
          {t('water.title')}
        </AppText>
      </View>
      <AppText variant="title" tabular>
        {t('water.ofGoal', { total: formatNumber(totalMl), goal: formatNumber(goalMl) })}
      </AppText>
      <View
        style={[styles.track, { backgroundColor: colors.surface }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          style={[styles.fill, { backgroundColor: colors.chartBar, width: `${share * 100}%` }]}
        />
      </View>
      {totalMl >= goalMl ? (
        <AppText variant="footnote" tone="secondary">
          {t('water.reached')}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        {WATER_SHORTCUTS_ML.map((ml) => (
          <View key={ml} style={styles.flex}>
            <Button
              variant="secondary"
              label={t('water.add', { ml: formatNumber(ml) })}
              onPress={() => onAdd(ml)}
            />
          </View>
        ))}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  flex: {
    flex: 1,
  },
  track: {
    height: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: 8,
    borderRadius: radius.pill,
  },
  actions: {
    flexDirection: 'row',
    gap: space[2],
  },
});
