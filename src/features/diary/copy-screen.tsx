import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { CopyIcon } from '@/components/icons';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useUndo } from '@/components/undo-bar';
import { copyMeal, dayEntries, recentDaysWithEntries, removeEntry } from '@/db/diary-repository';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import { formatKcal } from '@/i18n/format';
import { radius, space, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

import { useDiaryDay } from './diary-day';
import { dayLabel, totalText } from './entry-texts';
import { sumValues } from './nutrition';
import { dateParam, mealParam } from './route-params';

const DAYS_SHOWN = 14;

/** Copies one meal from another day into the same meal of the chosen day. */
export function CopyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, shadows } = useTheme();
  const reducedMotion = useReducedMotion();
  const showUndo = useUndo((state) => state.show);
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');
  const mealName = t(`meals.${meal}`);
  const today = localDate(new Date());

  // Recent days that have this meal, read once when the screen opens.
  const [days] = useState(() =>
    recentDaysWithEntries(userDb, { except: date, limit: 60 })
      .map((day) => ({
        date: day,
        entries: dayEntries(userDb, day).filter((entry) => entry.meal === meal),
      }))
      .filter((day) => day.entries.length > 0)
      .slice(0, DAYS_SHOWN),
  );

  function copyFrom(fromDate: string) {
    const ids = copyMeal(userDb, appEnv, { fromDate, fromMeal: meal, toDate: date, toMeal: meal });
    showUndo(t('diary.copiedMeal', { count: ids.length, meal: mealName }), () => {
      for (const id of ids) removeEntry(userDb, appEnv, id);
    });
    router.back();
  }

  return (
    <Screen
      withBackHeader
      title={t('copy.title', { meal: mealName })}
      titleSize="display"
      subtitle={t('copy.subtitle')}
    >
      {days.length === 0 ? (
        <EmptyState
          icon={<CopyIcon color={colors.textMuted} size={24} />}
          title={t('copy.noneTitle')}
          text={t('copy.none')}
        />
      ) : (
        <View style={styles.list}>
          {days.map((day) => (
            <Pressable
              key={day.date}
              accessibilityRole="button"
              onPress={() => copyFrom(day.date)}
              style={({ pressed }) => [
                styles.day,
                {
                  backgroundColor: colors.sheet,
                  borderColor: colors.edge,
                  boxShadow: shadows[1],
                },
                pressed && { transform: reducedMotion ? [] : [{ scale: 0.98 }] },
              ]}
            >
              <View style={styles.dayHeader}>
                <AppText variant="headline" style={styles.flex}>
                  {dayLabel(t, day.date, today)}
                </AppText>
                <AppText variant="label" tone="secondary" tabular>
                  {totalText(t, sumValues(day.entries).energyKcal, (kcal) =>
                    t('common.kcal', { value: formatKcal(kcal) }),
                  )}
                </AppText>
              </View>
              <AppText variant="footnote" tone="muted">
                {t('copy.entries', { count: day.entries.length })} ·{' '}
                {day.entries.map((entry) => entry.name).join(', ')}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space[3],
  },
  day: {
    gap: space[1],
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: space[4],
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space[2],
  },
  flex: {
    flex: 1,
  },
});
