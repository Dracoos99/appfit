import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Callout } from '@/components/callout';
import { BarChart } from '@/components/charts/bar-chart';
import { shortDate } from '@/components/charts/chart-scale';
import { LineChart } from '@/components/charts/line-chart';
import { IconButton } from '@/components/icon-button';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons';
import { Screen, Section } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { Stat } from '@/components/stat';
import { Bezel, Panel } from '@/components/surfaces';
import { useUndo } from '@/components/undo-bar';
import { completeDaysQuery, entriesBetweenQuery } from '@/db/diary-repository';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import {
  goalsQuery,
  removeWeight,
  restoreWeight,
  settingQuery,
  settingValue,
  weightsQuery,
} from '@/db/user-repository';
import { addDays } from '@/features/diary/dates';
import { formatKcal, formatLocalDate, formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import { adaptiveProposal, proposalInputFrom } from './adaptive-proposal';
import { adherence, energyByDay } from './adherence';
import { recalcSuggestion } from './recalc';
import { latestTrend, trendInRange } from './weight-trend';
import { weekStart, weeklySummary } from './weekly';

const RANGES = { month: 30, quarter: 91, year: 365 } as const;
type Range = keyof typeof RANGES;

/** "Progreso": weight with its trend, the week's calories and macros, and adherence. */
export function ProgressScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const showUndo = useUndo((state) => state.show);
  const months = t('charts.months').split(',');

  const today = localDate(new Date());
  const [range, setRange] = useState<Range>('month');
  const [week, setWeek] = useState(() => weekStart(today));
  const weekEnd = addDays(week, 6);
  const since30 = addDays(today, -29);

  const weights = useLiveQuery(weightsQuery(userDb));
  const goals = useLiveQuery(goalsQuery(userDb));
  const weekEntries = useLiveQuery(entriesBetweenQuery(userDb, week, weekEnd), [week]);
  const monthEntries = useLiveQuery(entriesBetweenQuery(userDb, since30, today), [since30]);
  const completeDays = useLiveQuery(completeDaysQuery(userDb, since30, today), [since30]);
  const rejected = useLiveQuery(settingQuery(userDb, 'adaptive_rejected_on'));

  if (goals.updatedAt === undefined || weights.updatedAt === undefined) {
    return null;
  }
  if (goals.data.length === 0) {
    return <Redirect href="/onboarding" />;
  }

  // --- Weight ---
  const trend = trendInRange(weights.data, today, RANGES[range]);
  const currentTrend = latestTrend(weights.data);
  const lastWeighing = weights.data[0];
  const recalc = recalcSuggestion({
    trendKg: currentTrend,
    goalWeightKg: goals.data[0].inputWeightKg,
  });

  // The only weighing left cannot go: the profile and the goal need a weight.
  const canRemove = weights.data.length > 1;

  function remove(id: string, weightKg: number) {
    if (!removeWeight(userDb, appEnv, id)) return;
    showUndo(t('progress.weightRemoved', { weight: formatNumber(weightKg, 1) }), () =>
      restoreWeight(userDb, appEnv, id),
    );
  }

  // --- Week ---
  const summary = weeklySummary({ start: week, entries: weekEntries.data, goals: goals.data });
  const weekGoal = summary.days[6].goal;
  const isCurrentWeek = week === weekStart(today);
  const averageStat = (
    key: 'energyKcal' | 'proteinG' | 'fatG' | 'carbsTotalG',
    goal: number | undefined,
  ) => {
    const total = summary.averages[key];
    const unit = key === 'energyKcal' ? 'common.kcal' : 'common.grams';
    const show = (value: number) =>
      t(unit, { value: key === 'energyKcal' ? formatKcal(value) : formatNumber(value) });
    const notes = [
      goal === undefined ? null : t('progress.averageGoal', { value: show(goal) }),
      total.partial ? t('progress.partialAverage') : null,
    ].filter(Boolean);
    return (
      <Stat
        key={key}
        label={t(`nutrients.${key}`)}
        value={total.value === null ? t('common.noData') : show(total.value)}
        note={notes.join(' · ') || undefined}
      />
    );
  };

  // --- Adaptive expenditure (phase 7) ---
  const proposal = adaptiveProposal(
    proposalInputFrom(userDb, today, settingValue('adaptive_rejected_on', rejected.data[0])),
  );

  // --- Adherence ---
  const energy = energyByDay(monthEntries.data);
  const completeDates = completeDays.data.map((row) => row.date);
  const adherenceStat = (label: string, windowDays: number) => {
    const result = adherence({
      today,
      windowDays,
      completeDates,
      energyByDay: energy,
      goals: goals.data,
    });
    return (
      <Stat
        label={label}
        value={
          result.pct === null
            ? t('progress.noCompleteDays')
            : t('progress.adherenceValue', { pct: formatNumber(result.pct) })
        }
        note={
          result.pct === null
            ? undefined
            : t('progress.adherenceNote', {
                within: result.withinDays,
                complete: result.completeDays,
              })
        }
      />
    );
  };

  return (
    <Screen withTabBar title={t('progress.title')} subtitle={t('progress.subtitle')}>
      <View style={styles.protagonist}>
        <SegmentedControl
          accessibilityLabel={t('progress.range')}
          options={[
            { value: 'month', label: t('progress.rangeMonth') },
            { value: 'quarter', label: t('progress.range3Months') },
            { value: 'year', label: t('progress.rangeYear') },
          ]}
          value={range}
          onChange={setRange}
        />
        <Bezel>
          {currentTrend !== null && lastWeighing ? (
            <LineChart
              title={t('progress.weight')}
              subtitle={t('progress.lastWeighing', {
                weight: formatNumber(lastWeighing.weightKg, 1),
                date: formatLocalDate(lastWeighing.date),
              })}
              latest={t('common.kg', { value: formatNumber(currentTrend, 1) })}
              latestLabel={t('progress.trend')}
              unit="kg"
              points={trend.map((p) => ({ date: p.date, value: p.weightKg, line: p.trendKg }))}
              months={months}
              accessibilityLabel={t('progress.weightChart', {
                trend: formatNumber(currentTrend, 1),
                weight: formatNumber(lastWeighing.weightKg, 1),
              })}
            />
          ) : (
            <AppText variant="body" tone="secondary">
              {t('progress.noWeighings')}
            </AppText>
          )}
        </Bezel>
        <AppText variant="footnote" tone="muted">
          {t('progress.trendNote')}
        </AppText>
        <Button label={t('progress.logWeight')} onPress={() => router.push('/weight')} />
      </View>

      {recalc.suggest && currentTrend !== null && recalc.changePct !== null ? (
        <View style={styles.group}>
          <Callout tone="info" title={t('progress.recalcTitle')}>
            {t('progress.recalc', {
              from: formatNumber(goals.data[0].inputWeightKg, 1),
              to: formatNumber(currentTrend, 1),
              pct: formatNumber(recalc.changePct, 1),
            })}
          </Callout>
          <Button
            variant="secondary"
            label={t('progress.recalcAction')}
            onPress={() => router.push('/goal')}
          />
        </View>
      ) : null}

      {weights.data.length > 0 ? (
        <Section title={t('progress.recentWeighings')}>
          <Panel>
            {weights.data.slice(0, 5).map((weighing) => (
              <View
                key={weighing.id}
                style={[styles.weighing, { borderTopColor: colors.dividerSoft }]}
              >
                <AppText variant="body" tone="secondary" style={styles.flex}>
                  {formatLocalDate(weighing.date)}
                </AppText>
                <AppText variant="body" tabular>
                  {t('common.kg', { value: formatNumber(weighing.weightKg, 1) })}
                </AppText>
                {canRemove ? (
                  <View style={styles.rowAction}>
                    <Button
                      variant="ghost"
                      label={t('progress.removeWeight')}
                      accessibilityLabel={t('progress.removeWeightLabel', {
                        weight: formatNumber(weighing.weightKg, 1),
                        date: formatLocalDate(weighing.date),
                      })}
                      onPress={() => remove(weighing.id, weighing.weightKg)}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </Panel>
          {canRemove ? null : (
            <AppText variant="footnote" tone="muted">
              {t('progress.onlyWeighing')}
            </AppText>
          )}
        </Section>
      ) : null}

      <Section title={t('progress.week')}>
        <View style={styles.weekRow}>
          <IconButton
            label={t('progress.previousWeek')}
            icon={<ChevronLeftIcon color={colors.text} size={20} />}
            onPress={() => setWeek(addDays(week, -7))}
          />
          <AppText variant="label" tabular style={styles.weekTitle}>
            {t('progress.weekRange', {
              from: shortDate(week, months),
              to: shortDate(weekEnd, months),
            })}
          </AppText>
          {isCurrentWeek ? (
            <View style={styles.weekSpacer} />
          ) : (
            <IconButton
              label={t('progress.nextWeek')}
              icon={<ChevronRightIcon color={colors.text} size={20} />}
              onPress={() => setWeek(addDays(week, 7))}
            />
          )}
        </View>
        <Panel>
          <BarChart
            title={t('progress.kcalChart')}
            unit="kcal"
            bars={summary.days.map((day) => ({
              date: day.date,
              value: day.entryCount === 0 ? null : day.totals.energyKcal.value,
              partial: day.totals.energyKcal.partial,
            }))}
            goal={weekGoal?.kcal ?? null}
            goalLabel={
              weekGoal ? t('progress.goalLine', { kcal: formatKcal(weekGoal.kcal) }) : undefined
            }
            legend={t('progress.partialLegend')}
            months={months}
            accessibilityLabel={t('progress.kcalChartLabel', {
              goal: weekGoal ? formatKcal(weekGoal.kcal) : '—',
            })}
          />
        </Panel>
        {summary.loggedDays === 0 ? (
          <AppText variant="body" tone="secondary">
            {t('progress.noEntriesWeek')}
          </AppText>
        ) : (
          <>
            <AppText variant="label" tone="secondary">
              {t('progress.averages')}
            </AppText>
            <View style={styles.stats}>
              {averageStat('energyKcal', summary.goalAverage?.kcal)}
              {averageStat('proteinG', summary.goalAverage?.proteinG)}
              {averageStat('fatG', summary.goalAverage?.fatG)}
              {averageStat('carbsTotalG', summary.goalAverage?.carbsG)}
            </View>
          </>
        )}
      </Section>

      <Section title={t('progress.adherence')}>
        <AppText variant="footnote" tone="secondary">
          {t('progress.adherenceHint')}
        </AppText>
        <View style={styles.stats}>
          {adherenceStat(t('progress.last7'), 7)}
          {adherenceStat(t('progress.last30'), 30)}
        </View>
      </Section>

      <Section title={t('adaptive.section')}>
        {proposal.status === 'proposal' ? (
          <Callout tone="info">{t('adaptive.proposalReady')}</Callout>
        ) : (
          <AppText variant="footnote" tone="secondary">
            {proposal.status === 'waiting'
              ? t('adaptive.waiting', { date: formatLocalDate(proposal.until) })
              : proposal.status === 'insufficient'
                ? t('adaptive.insufficient')
                : proposal.status === 'blocked'
                  ? t('adaptive.blocked')
                  : t('adaptive.unchanged')}
          </AppText>
        )}
        <Button
          variant="secondary"
          label={t(proposal.status === 'proposal' ? 'adaptive.seeProposal' : 'adaptive.see')}
          onPress={() => router.push('/adaptive')}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  protagonist: {
    gap: space[3],
  },
  group: {
    gap: space[3],
  },
  weighing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    borderTopWidth: 1,
  },
  flex: {
    flex: 1,
  },
  rowAction: {
    minWidth: 88,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  weekTitle: {
    flex: 1,
    textAlign: 'center',
  },
  weekSpacer: {
    width: 48,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[4],
  },
});
