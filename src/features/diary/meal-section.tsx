import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ChevronRightIcon } from '@/components/icons';
import { Panel } from '@/components/surfaces';
import type { DiaryEntry, Meal } from '@/db/diary-repository';
import { formatKcal } from '@/i18n/format';
import { layout, space, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

import { amountText, kcalText, totalText } from './entry-texts';
import { entryValues, sumValues } from './nutrition';

type Props = {
  meal: Meal;
  entries: DiaryEntry[];
  onAdd: () => void;
  onCopy?: () => void;
  onOpenEntry?: (id: string) => void;
};

/** One meal of the day: its entries, its subtotal and the way to add to it. */
export function MealSection({ meal, entries, onAdd, onCopy, onOpenEntry }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const subtotal = sumValues(entries).energyKcal;

  return (
    <Panel>
      <View style={styles.header}>
        <AppText variant="headline" accessibilityRole="header" style={styles.flex}>
          {t(`meals.${meal}`)}
        </AppText>
        {entries.length > 0 ? (
          <AppText variant="label" tone="secondary" tabular>
            {totalText(t, subtotal, (kcal) => t('common.kcal', { value: formatKcal(kcal) }))}
          </AppText>
        ) : null}
      </View>

      {entries.length === 0 ? (
        <AppText variant="footnote" tone="muted">
          {t('diary.mealEmpty')}
        </AppText>
      ) : (
        <View>
          {entries.map((entry) => (
            <Pressable
              key={entry.id}
              accessibilityRole={onOpenEntry ? 'button' : undefined}
              disabled={!onOpenEntry}
              onPress={() => onOpenEntry?.(entry.id)}
              style={({ pressed }) => [
                styles.row,
                { borderTopColor: colors.dividerSoft },
                pressed && { transform: reducedMotion ? [] : [{ scale: 0.98 }] },
              ]}
            >
              <View style={styles.flex}>
                <AppText variant="body">{entry.name}</AppText>
                <AppText variant="footnote" tone="muted" tabular>
                  {amountText(t, entry)} · {kcalText(t, entryValues(entry).energyKcal)}
                </AppText>
              </View>
              {onOpenEntry ? <ChevronRightIcon color={colors.textMuted} /> : null}
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button variant="secondary" label={t('diary.add')} onPress={onAdd} />
        </View>
        {onCopy ? (
          <View style={styles.flex}>
            <Button variant="ghost" label={t('diary.copyFrom')} onPress={onCopy} />
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space[2],
  },
  flex: {
    flex: 1,
  },
  row: {
    minHeight: layout.tap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    borderTopWidth: 1,
    paddingVertical: space[2],
  },
  actions: {
    flexDirection: 'row',
    gap: space[2],
  },
});
