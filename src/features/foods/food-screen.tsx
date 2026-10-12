import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { StarIcon } from '@/components/icons';
import { Section, Screen } from '@/components/screen';
import { useUndo } from '@/components/undo-bar';
import { useCatalogDb, useOffDb } from '@/db/bundled-databases-provider';
import {
  addEntry,
  isFavorite,
  lastAmount,
  removeEntry,
  setFavorite,
  type FoodRef,
} from '@/db/diary-repository';
import { appEnv, userDb } from '@/db/user-db';
import { useDiaryDay } from '@/features/diary/diary-day';
import { entryFromFood } from '@/features/diary/entry-from-food';
import { entryValues } from '@/features/diary/nutrition';
import { initialAmount } from '@/features/diary/portion';
import { dateParam, mealParam } from '@/features/diary/route-params';
import { parseDecimal } from '@/features/profile/profile-form';
import { formatNumber } from '@/i18n/format';
import { useTheme } from '@/theme';

import type { FoodDetail } from './food-detail';
import { AmountField, FoodFacts, NutrientTable } from './food-parts';
import { loadFood } from './load-food';
import { OctagonPanel } from './octagon-panel';

type Loaded = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; food: FoodDetail };

function refParam(origin: string | undefined, key: string | undefined): FoodRef | null {
  if (key === undefined || key === '') return null;
  return origin === 'catalog' || origin === 'off' || origin === 'custom' || origin === 'recipe'
    ? { origin, foodKey: key }
    : null;
}

/** A food with its confidence label, the amount and its values, ready to add to a meal. */
export function FoodScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const showUndo = useUndo((state) => state.show);
  const params = useLocalSearchParams<{
    origin?: string;
    key?: string;
    date?: string;
    meal?: string;
  }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');
  const ref = useMemo(() => refParam(params.origin, params.key), [params.origin, params.key]);

  const catalog = useCatalogDb();
  const off = useOffDb();
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [text, setText] = useState('');
  const [favorite, setFavoriteState] = useState(() => (ref ? isFavorite(userDb, ref) : false));

  useEffect(() => {
    if (ref === null) return;
    let cancelled = false;
    loadFood({ catalog, off, user: userDb }, ref).then((food) => {
      if (cancelled) return;
      if (food === null) {
        setLoaded({ status: 'missing' });
        return;
      }
      const amount = initialAmount({
        lastAmount: lastAmount(userDb, ref),
        defaultServingGrams: food.servings.find((serving) => serving.isDefault)?.grams ?? null,
        labelServing: food.servingAmount,
      });
      setText(String(amount));
      setLoaded({ status: 'ready', food });
    });
    return () => {
      cancelled = true;
    };
  }, [ref, catalog, off]);

  if (ref === null || loaded.status === 'missing') {
    return (
      <Screen withBackHeader title={t('food.notFound')}>
        <View />
      </Screen>
    );
  }
  if (loaded.status === 'loading') {
    return null;
  }

  const { food } = loaded;
  // The serving on the label of an own product is one more shortcut (in g or ml).
  const servings =
    food.servingAmount === null
      ? food.servings
      : [
          ...food.servings,
          { label: t('food.labelServing'), grams: food.servingAmount, isDefault: false },
        ];
  // Octagons need label values: Open Food Facts and own products with their own values.
  const showOctagons = food.origin === 'off' || (food.origin === 'custom' && food.linked === null);
  const parsed = parseDecimal(text);
  const amount = parsed !== null && parsed > 0 ? parsed : null;
  const mealName = t(`meals.${meal}`);
  const unitText = (value: number) =>
    food.basis === '100ml'
      ? t('diary.amountMl', { value: formatNumber(value, 1) })
      : t('diary.amountGrams', { value: formatNumber(value, 1) });

  function toggleFavorite() {
    if (ref === null) return;
    setFavorite(userDb, appEnv, ref, !favorite);
    setFavoriteState(!favorite);
  }

  function add() {
    if (amount === null) return;
    const id = addEntry(userDb, appEnv, entryFromFood(food, { date, meal, amount }));
    useDiaryDay.getState().setDate(date);
    showUndo(t('diary.added', { name: food.name, meal: mealName }), () =>
      removeEntry(userDb, appEnv, id),
    );
    router.dismissTo('/today');
  }

  return (
    <Screen
      withBackHeader
      title={food.name}
      titleSize="display"
      subtitle={food.brand ?? undefined}
      headerEnd={
        <IconButton
          label={favorite ? t('food.favoriteOn') : t('food.favorite')}
          selected={favorite}
          icon={<StarIcon color={favorite ? colors.accent : colors.text} size={20} />}
          onPress={toggleFavorite}
        />
      }
      footer={
        <Button
          label={t('diary.addTo', { meal: mealName })}
          onPress={add}
          disabled={amount === null}
          disabledReason={t('food.amountError')}
        />
      }
    >
      <FoodFacts origin={food.origin} quality={food.quality} detail={food} />
      <AmountField
        basis={food.basis}
        text={text}
        onChangeText={setText}
        amount={amount}
        servings={servings}
      />
      <NutrientTable
        title={
          amount === null
            ? t(food.basis === '100ml' ? 'food.per100ml' : 'food.per100g')
            : t('food.forAmount', { amount: unitText(amount) })
        }
        values={
          amount === null ? food.values : entryValues({ ...food.values, basis: food.basis, amount })
        }
      />
      {showOctagons ? (
        <Section title={t('octagons.title')}>
          <OctagonPanel food={food} />
        </Section>
      ) : null}
    </Screen>
  );
}
