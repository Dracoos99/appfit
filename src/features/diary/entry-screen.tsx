import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Section, Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { useUndo } from '@/components/undo-bar';
import {
  getEntry,
  MEALS,
  removeEntry,
  restoreEntry,
  updateEntry,
  type Meal,
} from '@/db/diary-repository';
import { appEnv, userDb } from '@/db/user-db';
import { AmountField, FoodFacts, NutrientTable } from '@/features/foods/food-parts';
import { parseDecimal } from '@/features/profile/profile-form';

import { amountText } from './entry-texts';
import { entryValues } from './nutrition';

/** A saved entry: its copied values, its amount and its meal; saved or removed from here. */
export function EntryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const showUndo = useUndo((state) => state.show);
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: the values are the entry's own copy and nothing else changes them meanwhile.
  const [entry] = useState(() => getEntry(userDb, id));
  const [text, setText] = useState(entry?.amount === null ? '' : String(entry?.amount ?? ''));
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? 'breakfast');

  if (entry === undefined || entry.deletedAt !== null) {
    return (
      <Screen withBackHeader title={t('food.entryNotFound')}>
        <View />
      </Screen>
    );
  }

  const parsed = parseDecimal(text);
  const byAmount = entry.basis !== 'entry';
  const amount = byAmount ? (parsed !== null && parsed > 0 ? parsed : null) : null;
  const canSave = !byAmount || amount !== null;
  const shown = { ...entry, amount: byAmount ? amount : null };

  function save() {
    if (!canSave || entry === undefined) return;
    updateEntry(userDb, appEnv, entry.id, byAmount ? { amount, meal } : { meal });
    router.back();
  }

  function remove() {
    if (entry === undefined) return;
    removeEntry(userDb, appEnv, entry.id);
    showUndo(t('diary.removed', { name: entry.name }), () =>
      restoreEntry(userDb, appEnv, entry.id),
    );
    router.back();
  }

  return (
    <Screen
      withBackHeader
      title={entry.name}
      titleSize="display"
      subtitle={entry.brand ?? undefined}
      footer={
        <>
          <Button
            label={t('food.saveChanges')}
            onPress={save}
            disabled={!canSave}
            disabledReason={t('food.amountError')}
          />
          <Button variant="secondary" label={t('food.remove')} onPress={remove} />
        </>
      }
    >
      <FoodFacts origin={entry.origin} quality={entry.quality} />
      {entry.basis === '100g' || entry.basis === '100ml' ? (
        <AmountField
          basis={entry.basis}
          text={text}
          onChangeText={setText}
          amount={amount}
          servings={[]}
        />
      ) : null}
      <Section title={t('food.meal')}>
        <SegmentedControl
          accessibilityLabel={t('food.meal')}
          options={MEALS.map((value) => ({ value, label: t(`meals.${value}`) }))}
          value={meal}
          onChange={setMeal}
        />
      </Section>
      {byAmount && amount === null ? null : (
        <NutrientTable
          title={
            byAmount ? t('food.forAmount', { amount: amountText(t, shown) }) : t('diary.quickEntry')
          }
          values={entryValues(shown)}
        />
      )}
      <AppText variant="footnote" tone="muted">
        {t('food.copiedValues')}
      </AppText>
    </Screen>
  );
}
