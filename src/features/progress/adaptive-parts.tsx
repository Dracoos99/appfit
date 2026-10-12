import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Callout } from '@/components/callout';
import { Panel } from '@/components/surfaces';
import { formatKcal, formatLocalDate, formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import type { Proposal } from './adaptive-proposal';

function Row({ title, value, explain }: { title: string; value: string; explain?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: colors.dividerSoft }]}>
      <View style={styles.rowHead}>
        <AppText variant="label" style={styles.flex}>
          {title}
        </AppText>
        <AppText variant="body" tabular>
          {value}
        </AppText>
      </View>
      {explain ? (
        <AppText variant="footnote" tone="secondary">
          {explain}
        </AppText>
      ) : null}
    </View>
  );
}

/** What the adaptive estimate found, step by step, or what it still needs (docs/03 §10). */
export function AdaptiveExplanation({ proposal }: { proposal: Proposal }) {
  const { t } = useTranslation();
  const kcal = (value: number) => t('common.kcal', { value: formatKcal(value) });

  if (proposal.status === 'waiting') {
    return <Callout>{t('adaptive.waiting', { date: formatLocalDate(proposal.until) })}</Callout>;
  }
  if (proposal.status === 'insufficient') {
    const { estimate } = proposal;
    return (
      <View style={styles.block}>
        <Callout>{t('adaptive.insufficient')}</Callout>
        <Panel>
          <AppText variant="headline" accessibilityRole="header">
            {t('adaptive.need')}
          </AppText>
          <Row
            title={t('adaptive.needDays', { have: estimate.elapsedDays, need: 21 })}
            value={
              estimate.reasons.includes('few_days') ? t('adaptive.missing') : t('adaptive.done')
            }
          />
          <Row
            title={t('adaptive.needComplete', {
              have: estimate.usableDays,
              need: estimate.requiredUsableDays,
            })}
            value={
              estimate.reasons.includes('few_complete_days')
                ? t('adaptive.missing')
                : t('adaptive.done')
            }
          />
          <Row
            title={t('adaptive.needWeighings', {
              have: estimate.weighings,
              need: estimate.requiredWeighings,
            })}
            value={
              estimate.reasons.includes('few_weighings')
                ? t('adaptive.missing')
                : t('adaptive.done')
            }
          />
        </Panel>
      </View>
    );
  }

  const { estimate } = proposal;
  return (
    <View style={styles.block}>
      {proposal.status === 'unchanged' ? (
        <Callout tone="ok">{t('adaptive.unchanged')}</Callout>
      ) : null}
      {proposal.status === 'blocked' ? (
        <Callout tone="warn">{t('adaptive.blocked')}</Callout>
      ) : null}
      <Panel>
        <AppText variant="headline" accessibilityRole="header">
          {t('adaptive.howTitle')}
        </AppText>
        <AppText variant="footnote" tone="muted" tabular>
          {t('adaptive.window', {
            from: formatLocalDate(estimate.windowStart),
            to: formatLocalDate(estimate.windowEnd),
          })}
        </AppText>
        <Row
          title={t('adaptive.intake')}
          value={kcal(estimate.meanIntakeKcal)}
          explain={t('adaptive.intakeExplain', { days: estimate.usableDays })}
        />
        <Row
          title={t('adaptive.trend')}
          value={t('common.kg', { value: formatNumber(estimate.trendChangeKg, 2) })}
          explain={t('adaptive.trendExplain', {
            from: formatNumber(estimate.trendStartKg, 1),
            to: formatNumber(estimate.trendEndKg, 1),
            days: estimate.elapsedDays,
          })}
        />
        <Row
          title={t('adaptive.observed')}
          value={kcal(estimate.observedTdee)}
          explain={t('adaptive.observedExplain')}
        />
        <Row
          title={t('adaptive.newTdee')}
          value={kcal(estimate.newTdee)}
          explain={estimate.capped ? t('adaptive.capped') : t('adaptive.newTdeeExplain')}
        />
        {proposal.status === 'proposal' ? (
          <Row
            title={t('adaptive.target')}
            value={kcal(proposal.built.data.targetKcal)}
            explain={t('adaptive.targetExplain', {
              from: formatKcal(proposal.currentTargetKcal),
              to: formatKcal(proposal.built.data.targetKcal),
            })}
          />
        ) : null}
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space[3],
  },
  row: {
    borderTopWidth: 1,
    paddingVertical: space[2],
    gap: 2,
  },
  rowHead: {
    flexDirection: 'row',
    gap: space[3],
    alignItems: 'baseline',
  },
  flex: {
    flex: 1,
  },
});
