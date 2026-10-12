import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { StarIcon } from '@/components/icons';
import { Section, Screen } from '@/components/screen';
import { Panel } from '@/components/surfaces';
import { SwitchRow } from '@/components/switch-row';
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
import {
  addSavedServing,
  removeSavedServing,
  restoreSavedServing,
  savedServingsQuery,
} from '@/db/recipe-repository';
import { appEnv, userDb } from '@/db/user-db';
import { useDiaryDay } from '@/features/diary/diary-day';
import { entryFromFood } from '@/features/diary/entry-from-food';
import { entryValues } from '@/features/diary/nutrition';
import { initialAmount, rawFromCooked } from '@/features/diary/portion';
import { dateParam, mealParam } from '@/features/diary/route-params';
import { parseDecimal } from '@/features/profile/profile-form';
import { formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import type { FoodDetail } from './food-detail';
import { catalogKey } from './catalog-repository';
import { CookingMethodPicker } from './cooking-method-picker';
import { AmountField, FoodFacts, NutrientTable } from './food-parts';
import { loadFood } from './load-food';
import { OctagonPanel } from './octagon-panel';
import { RecipeVariantPicker } from './recipe-variant-picker';
import { SavedServings } from './saved-servings';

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
  // Phase 6: the cooking method when the food was weighed cooked; null when weighed raw.
  const [cookedMethod, setCookedMethod] = useState<string | null>(null);
  // Hooks run before the early returns: a missing reference watches an impossible key.
  const saved = useLiveQuery(
    savedServingsQuery(userDb, ref ?? { origin: 'catalog', foodKey: '' }),
    [ref],
  );

  // Read again each time the screen comes back to the front: a recipe edited on top of it
  // shows its new values. The amount is set only on the first read.
  const [reads, setReads] = useState(0);
  useFocusEffect(useCallback(() => setReads((count) => count + 1), []));
  const amountSet = useRef(false);

  useEffect(() => {
    if (ref === null) return;
    let cancelled = false;
    loadFood({ catalog, off, user: userDb }, ref).then((food) => {
      if (cancelled) return;
      if (food === null) {
        setLoaded({ status: 'missing' });
        return;
      }
      if (!amountSet.current) {
        amountSet.current = true;
        const amount = initialAmount({
          lastAmount: lastAmount(userDb, ref),
          defaultServingGrams: food.servings.find((serving) => serving.isDefault)?.grams ?? null,
          labelServing: food.servingAmount,
        });
        setText(String(amount));
      }
      setLoaded({ status: 'ready', food });
    });
    return () => {
      cancelled = true;
    };
  }, [ref, catalog, off, reads]);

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
          {
            // A recipe's serving is one of its portions; an own product's, the label's.
            label: t(food.origin === 'recipe' ? 'recipe.oneServing' : 'food.labelServing'),
            grams: food.servingAmount,
            isDefault: false,
          },
        ];
  const allServings = [
    ...servings,
    ...saved.data.map((serving) => ({
      label: serving.label,
      grams: serving.amount,
      isDefault: false,
    })),
  ];
  // Octagons need label values: Open Food Facts and own products with their own values.
  const showOctagons = food.origin === 'off' || (food.origin === 'custom' && food.linked === null);
  const parsed = parseDecimal(text);
  const typed = parsed !== null && parsed > 0 ? parsed : null;
  // Weighed cooked: the entry keeps the raw grams the catalog values are for (TAFERA II).
  const factor = food.cookingFactors.find((f) => f.method === cookedMethod) ?? null;
  const amount = typed !== null && factor !== null ? rawFromCooked(typed, factor.factor) : typed;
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
      {food.origin === 'catalog' && food.provenance?.variants ? (
        <RecipeVariantPicker
          variants={food.provenance.variants}
          current={ref.foodKey.slice(ref.foodKey.indexOf(':') + 1)}
          // Each variant is a recipe of its own: open it, with its own serving and values.
          onChange={(sourceId) =>
            router.replace({
              pathname: '/food',
              params: { origin: 'catalog', key: catalogKey('curated', sourceId), date, meal },
            })
          }
        />
      ) : null}
      <AmountField
        basis={food.basis}
        text={text}
        onChangeText={setText}
        amount={typed}
        // Servings are raw amounts: weighing cooked, only the plain shortcuts apply.
        servings={cookedMethod === null ? allServings : []}
      />
      {food.cookingFactors.length > 0 ? (
        <View style={styles.cooked}>
          <SwitchRow
            label={t('food.weighedCooked')}
            hint={t('food.weighedCookedHint')}
            value={cookedMethod !== null}
            onChange={(on) => setCookedMethod(on ? food.cookingFactors[0].method : null)}
          />
          {cookedMethod !== null && food.cookingFactors.length > 1 ? (
            <CookingMethodPicker
              accessibilityLabel={t('food.cookingMethod')}
              options={food.cookingFactors.map((f) => ({ value: f.method, label: f.method }))}
              value={cookedMethod}
              onChange={setCookedMethod}
            />
          ) : null}
          {factor !== null && amount !== null ? (
            <AppText variant="footnote" tone="secondary" tabular>
              {t('food.rawEquivalent', {
                raw: formatNumber(amount, 1),
                factor: formatNumber(factor.factor, 3),
                source: factor.source,
              })}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <SavedServings
        servings={saved.data}
        // A saved serving is a raw amount; while weighing cooked, it is not offered.
        amount={factor === null ? amount : null}
        unit={food.basis === '100ml' ? 'ml' : 'g'}
        onSave={(label) => {
          if (ref === null || amount === null) return;
          addSavedServing(userDb, appEnv, ref, label, amount);
        }}
        onRemove={(id) => {
          const serving = saved.data.find((s) => s.id === id);
          removeSavedServing(userDb, appEnv, id);
          showUndo(t('servings.removed', { name: serving?.label ?? '' }), () =>
            restoreSavedServing(userDb, appEnv, id),
          );
        }}
      />
      <NutrientTable
        title={
          amount === null
            ? t(food.basis === '100ml' ? 'food.per100ml' : 'food.per100g')
            : t('food.forAmount', { amount: unitText(typed ?? amount) })
        }
        values={
          amount === null ? food.values : entryValues({ ...food.values, basis: food.basis, amount })
        }
      />
      {food.recipe ? (
        <Section title={t('recipe.detailIngredients')}>
          <AppText variant="footnote" tone="secondary" tabular>
            {t('recipe.detailCooked', {
              servings: food.recipe.servings,
              grams: formatNumber(food.recipe.finalCookedGrams / food.recipe.servings),
              cooked: formatNumber(food.recipe.finalCookedGrams),
            })}
          </AppText>
          <Panel>
            {food.recipe.ingredients.map((item, index) => (
              <View
                key={`${item.origin}|${item.foodKey}|${index}`}
                style={[
                  styles.ingredient,
                  index > 0 && { borderTopColor: colors.dividerSoft, borderTopWidth: 1 },
                ]}
              >
                <AppText
                  variant="body"
                  tone={item.name === null ? 'muted' : 'secondary'}
                  style={styles.flex}
                >
                  {item.name ?? t('recipe.missingIngredient')}
                </AppText>
                <AppText variant="body" tabular>
                  {`${formatNumber(item.amount, 1)} ${item.basis === '100ml' ? 'ml' : 'g'}`}
                </AppText>
              </View>
            ))}
          </Panel>
          {food.origin === 'recipe' ? (
            <Button
              variant="secondary"
              label={t('recipe.edit')}
              onPress={() =>
                router.push({ pathname: '/recipe', params: { id: food.foodKey, date, meal } })
              }
            />
          ) : null}
        </Section>
      ) : null}
      {showOctagons ? (
        <Section title={t('octagons.title')}>
          <OctagonPanel food={food} />
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cooked: {
    gap: space[2],
  },
  ingredient: {
    flexDirection: 'row',
    gap: space[3],
    paddingVertical: space[2],
  },
  flex: {
    flex: 1,
  },
});
