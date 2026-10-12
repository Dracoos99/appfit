import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons';
import { Screen } from '@/components/screen';
import { Panel } from '@/components/surfaces';
import { SwitchRow } from '@/components/switch-row';
import { useUndo } from '@/components/undo-bar';
import {
  copyDay,
  dayEntriesQuery,
  dayStatusQuery,
  MEALS,
  removeEntry,
  setDayComplete,
} from '@/db/diary-repository';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import { goalsQuery, settingQuery, settingValue } from '@/db/user-repository';
import { addWater, dayWaterQuery, removeWater } from '@/db/water-repository';
import { capitalize, formatDayName, formatNumber } from '@/i18n/format';
import { useTheme } from '@/theme';

import { addDays, dayKind } from './dates';
import { goalForDay } from './day-goal';
import { DaySummary } from './day-summary';
import { useDiaryDay } from './diary-day';
import { MealSection } from './meal-section';
import { WaterPanel } from './water-panel';

/** "Hoy": the chosen day's totals against the goal and its four meals. */
export function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const date = useDiaryDay((state) => state.date);
  const setDate = useDiaryDay((state) => state.setDate);
  const showUndo = useUndo((state) => state.show);

  // Read on every render, so the app left open past midnight still knows which day is today.
  const today = localDate(new Date());
  const previousDate = addDays(date, -1);
  const entries = useLiveQuery(dayEntriesQuery(userDb, date), [date]);
  const previousEntries = useLiveQuery(dayEntriesQuery(userDb, previousDate), [previousDate]);
  const status = useLiveQuery(dayStatusQuery(userDb, date), [date]);
  const goals = useLiveQuery(goalsQuery(userDb));
  const water = useLiveQuery(dayWaterQuery(userDb, date), [date]);
  const waterGoal = useLiveQuery(settingQuery(userDb, 'water_goal_ml'));

  if (goals.updatedAt === undefined || entries.updatedAt === undefined) {
    return null;
  }
  if (goals.data.length === 0) {
    return <Redirect href="/onboarding" />;
  }

  const kind = dayKind(date, today);
  const dayName = capitalize(formatDayName(date));
  const isEmpty = entries.data.length === 0;

  function drink(ml: number) {
    const id = addWater(userDb, appEnv, date, ml);
    showUndo(t('water.added', { ml: formatNumber(ml) }), () => removeWater(userDb, appEnv, id));
  }

  function copyPreviousDay() {
    const ids = copyDay(userDb, appEnv, previousDate, date);
    showUndo(t('diary.copiedDay', { count: ids.length }), () => {
      for (const id of ids) removeEntry(userDb, appEnv, id);
    });
  }

  return (
    <Screen
      withTabBar
      title={kind === 'other' ? dayName : t(`diary.${kind}`)}
      subtitle={kind === 'other' ? undefined : dayName}
      headerEnd={
        <>
          <IconButton
            label={t('diary.previousDay')}
            icon={<ChevronLeftIcon color={colors.text} size={20} />}
            onPress={() => setDate(previousDate)}
          />
          <IconButton
            label={t('diary.nextDay')}
            icon={<ChevronRightIcon color={colors.text} size={20} />}
            onPress={() => setDate(addDays(date, 1))}
          />
        </>
      }
    >
      {kind === 'today' ? null : (
        <Button variant="ghost" label={t('diary.goToToday')} onPress={() => setDate(today)} />
      )}

      <DaySummary entries={entries.data} goal={goalForDay(goals.data, date)} />

      {isEmpty && previousEntries.data.length > 0 ? (
        <Button
          variant="secondary"
          label={kind === 'today' ? t('diary.copyYesterday') : t('diary.copyPreviousDay')}
          onPress={copyPreviousDay}
        />
      ) : null}

      {MEALS.map((meal) => (
        <MealSection
          key={meal}
          meal={meal}
          entries={entries.data.filter((entry) => entry.meal === meal)}
          onAdd={() => router.push({ pathname: '/search', params: { date, meal } })}
          onOpenEntry={(id) => router.push({ pathname: '/entry/[id]', params: { id } })}
          onCopy={() => router.push({ pathname: '/copy', params: { date, meal } })}
        />
      ))}

      <WaterPanel
        totalMl={Number(water.data[0]?.total ?? 0)}
        goalMl={settingValue('water_goal_ml', waterGoal.data[0])}
        onAdd={drink}
      />

      <Panel>
        <SwitchRow
          label={t('diary.dayComplete')}
          hint={t('diary.dayCompleteHint')}
          value={status.data[0]?.complete ?? false}
          onChange={(complete) => setDayComplete(userDb, appEnv, date, complete)}
        />
      </Panel>
    </Screen>
  );
}
