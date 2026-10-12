import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Stat } from '@/components/stat';
import { Bezel } from '@/components/surfaces';
import { Tag } from '@/components/tag';
import { formatKcal, formatNumber } from '@/i18n/format';
import { space } from '@/theme';

import { sumValues, type Total, type ValuedEntry } from './nutrition';

export type DayGoal = { targetKcal: number; proteinG: number; fatG: number; carbsG: number };

/** The protagonist of "Hoy": kcal eaten and left, and the macros against the goal. */
export function DaySummary({ entries, goal }: { entries: ValuedEntry[]; goal?: DayGoal }) {
  const { t } = useTranslation();
  const totals = sumValues(entries);
  const energy = totals.energyKcal;
  // An empty day has eaten 0 kcal; a day whose entries all lack kcal has no figure to compare.
  const left = goal && energy.value !== null ? goal.targetKcal - energy.value : null;
  const partialTag = t('diary.partialTag');

  const macro = (label: string, total: Total, goalGrams: number | undefined) => {
    const grams = total.value === null ? null : formatNumber(total.value);
    const value =
      grams === null
        ? t('common.noData')
        : goalGrams === undefined
          ? t('common.grams', { value: grams })
          : t('diary.macroOfGoal', { value: grams, goal: formatNumber(goalGrams) });
    return <Stat label={label} value={value} note={total.partial ? partialTag : undefined} />;
  };

  return (
    <Bezel>
      <View style={styles.hero}>
        <AppText variant="label" tone="secondary">
          {t('diary.consumed')}
        </AppText>
        <View style={styles.figure}>
          <AppText variant="display" tabular>
            {energy.value === null ? t('common.noData') : formatKcal(energy.value)}
          </AppText>
          {energy.partial ? <Tag tone="outline" label={partialTag} /> : null}
        </View>
        {goal ? (
          <AppText variant="footnote" tone="muted" tabular>
            {t('diary.ofTarget', { target: formatKcal(goal.targetKcal) })}
          </AppText>
        ) : null}
        {left !== null ? (
          <AppText variant="headline" tone="secondary" tabular>
            {Math.round(left) > 0
              ? t('diary.remaining', { kcal: formatKcal(left) })
              : Math.round(left) < 0
                ? t('diary.over', { kcal: formatKcal(-left) })
                : t('diary.atTarget')}
          </AppText>
        ) : null}
      </View>
      <View style={styles.stats}>
        {macro(t('result.protein'), totals.proteinG, goal?.proteinG)}
        {macro(t('result.fat'), totals.fatG, goal?.fatG)}
        {macro(t('result.carbs'), totals.carbsTotalG, goal?.carbsG)}
      </View>
      {[energy, totals.proteinG, totals.fatG, totals.carbsTotalG].some((total) => total.partial) ? (
        <AppText variant="footnote" tone="muted">
          {t('diary.partialNote')}
        </AppText>
      ) : null}
    </Bezel>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: space[1],
  },
  figure: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space[2],
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space[6],
    rowGap: space[4],
  },
});
