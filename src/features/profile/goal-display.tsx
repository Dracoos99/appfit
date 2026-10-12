import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { BlockReason, GoalType } from '@/calc';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { Panel } from '@/components/surfaces';
import { Stat } from '@/components/stat';
import { formatKcal, formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import type { GoalView } from './goal-view';

/** The protagonist figure: the daily target, with the goal and the estimated rate. */
export function GoalHero({ view }: { view: GoalView }) {
  const { t } = useTranslation();
  const rate = Math.abs(view.actualRateKgPerWeek);
  const rateValues = { kg: formatNumber(rate, 2), pct: formatNumber(view.actualRatePct, 2) };
  const rateText =
    rate < 0.0005
      ? t('result.rateNone')
      : view.actualRateKgPerWeek < 0
        ? t('result.rateLoss', rateValues)
        : t('result.rateGain', rateValues);

  return (
    <View style={styles.hero}>
      <AppText variant="label" tone="secondary">
        {t(`goal.${view.goalType}`)}
      </AppText>
      <View style={styles.figure}>
        <AppText variant="display" tabular>
          {formatKcal(view.targetKcal)}
        </AppText>
        <AppText variant="headline" tone="secondary">
          {t('result.perDay')}
        </AppText>
      </View>
      <AppText variant="footnote" tone="muted" tabular>
        {rateText}
      </AppText>
    </View>
  );
}

export function MacroStats({ view }: { view: GoalView }) {
  const { t } = useTranslation();
  const grams = (value: number) => t('common.grams', { value: formatNumber(value) });
  return (
    <View style={styles.stats}>
      <Stat label={t('result.protein')} value={grams(view.proteinG)} />
      <Stat label={t('result.fat')} value={grams(view.fatG)} />
      <Stat label={t('result.carbs')} value={grams(view.carbsG)} />
      <Stat label={t('result.fiber')} value={grams(view.fiberG)} />
    </View>
  );
}

function Row({ title, value, explain }: { title: string; value: string; explain: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: colors.dividerSoft }]}>
      <View style={styles.rowTitle}>
        <AppText variant="label" style={styles.flex}>
          {title}
        </AppText>
        <AppText variant="label" tabular>
          {value}
        </AppText>
      </View>
      <AppText variant="footnote" tone="muted">
        {explain}
      </AppText>
    </View>
  );
}

/** BMR → TDEE → adjustment → target, each with one line, then what the limits changed. */
export function GoalExplanation({ view }: { view: GoalView }) {
  const { t } = useTranslation();
  const kcal = (value: number) => t('common.kcal', { value: formatKcal(value) });
  const change = view.targetKcal - view.tdee;
  const sign = change > 0.5 ? '+' : change < -0.5 ? '−' : '';

  return (
    <View style={styles.explanation}>
      <Panel>
        <Row
          title={t('result.bmr')}
          value={kcal(view.bmr)}
          explain={t('result.bmrExplain', { formula: t(`result.formula_${view.formula}`) })}
        />
        <Row
          title={t('result.tdee')}
          value={kcal(view.tdee)}
          explain={
            view.tdeeSource === 'adaptive'
              ? t('result.tdeeAdaptiveExplain')
              : t('result.tdeeExplain', { factor: formatNumber(view.activityFactor, 3) })
          }
        />
        <Row
          title={t(`result.${view.goalType}`)}
          value={`${sign}${kcal(Math.abs(change))}`}
          explain={t(`result.${view.goalType}Explain`)}
        />
        <Row
          title={t('result.target')}
          value={kcal(view.targetKcal)}
          explain={t('result.targetExplain')}
        />
      </Panel>
      {view.adjustments.map((adjustment) => (
        <Callout key={adjustment} tone="warn" title={t('result.adjustedTitle')}>
          {t(`result.adjustment.${adjustment}`, { floor: formatKcal(view.floorKcal) })}
        </Callout>
      ))}
      {view.notes.map((note) => (
        <Callout key={note} tone="info">
          {t(`result.note.${note}`)}
        </Callout>
      ))}
    </View>
  );
}

/** A blocked goal: why, and the goals that are allowed instead. */
export function GoalBlocked({
  reason,
  bmi,
  allowedGoals,
  onChoose,
}: {
  reason: BlockReason;
  bmi: number;
  allowedGoals: GoalType[];
  onChoose: (goal: GoalType) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.explanation}>
      <Callout tone="error" title={t('result.blockedTitle')}>
        {t(`result.blocked.${reason}`, { bmi: formatNumber(bmi, 1) })}
      </Callout>
      {allowedGoals.map((goal) => (
        <Button
          key={goal}
          variant="secondary"
          label={t(`goal.${goal}`)}
          onPress={() => onChoose(goal)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: space[1],
  },
  figure: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: space[2],
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space[6],
    rowGap: space[4],
  },
  explanation: {
    gap: space[3],
  },
  row: {
    gap: 2,
    borderTopWidth: 1,
    paddingTop: space[3],
  },
  rowTitle: {
    flexDirection: 'row',
    gap: space[2],
  },
  flex: {
    flex: 1,
  },
});
