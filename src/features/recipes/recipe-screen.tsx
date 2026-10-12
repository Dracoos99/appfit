import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Screen, Section } from '@/components/screen';
import { Panel } from '@/components/surfaces';
import { TextField } from '@/components/text-field';
import { useUndo } from '@/components/undo-bar';
import { useCatalogDb, useOffDb } from '@/db/bundled-databases-provider';
import { removeRecipe, restoreRecipe, saveRecipe } from '@/db/recipe-repository';
import { appEnv, userDb } from '@/db/user-db';
import { useDiaryDay } from '@/features/diary/diary-day';
import type { NutritionValues } from '@/features/diary/nutrition';
import { dateParam, mealParam } from '@/features/diary/route-params';
import { CookingMethodPicker } from '@/features/foods/cooking-method-picker';
import type { FoodDetail } from '@/features/foods/food-detail';
import { loadFood } from '@/features/foods/load-food';
import { parseDecimal } from '@/features/profile/profile-form';
import { formatKcal, formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import { useIngredientPick } from './ingredient-store';
import { recipeCookedEstimate, recipeServingGrams, recipeValues } from './recipe-calc';
import { recipeFormSchema } from './recipe-form';

type Row = {
  origin: 'catalog' | 'off' | 'custom';
  foodKey: string;
  /** null when the food is no longer in its database. */
  name: string | null;
  food: { basis: '100g' | '100ml'; values: NutritionValues } | null;
  amount: string;
  /** TAFERA table II for this food; empty without factors or with an older catalog.db. */
  factors: FoodDetail['cookingFactors'];
  /** Cooking method chosen for the estimate; NO_FACTOR counts the raw weight unchanged. */
  method: string;
};

// Not stored in user.db: the estimate only fills the cooked weight (F6-11).
const NO_FACTOR = '';

const positive = (text: string) => {
  const value = parseDecimal(text);
  return value !== null && value > 0 ? value : null;
};

/**
 * An own recipe: its raw ingredients, the weight of the cooked dish and its servings. The
 * values per 100 g are calculated over the cooked weight (docs/04, phase 6).
 */
export function RecipeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const showUndo = useUndo((state) => state.show);
  const params = useLocalSearchParams<{ id?: string; date?: string; meal?: string }>();
  const diaryDate = useDiaryDay((state) => state.date);
  const date = dateParam(params.date, diaryDate);
  const meal = mealParam(params.meal, 'snacks');
  const editingId = params.id || undefined;

  const catalog = useCatalogDb();
  const off = useOffDb();
  const dbs = useMemo(() => ({ catalog, off, user: userDb }), [catalog, off]);

  const [name, setName] = useState('');
  const [servings, setServings] = useState('1');
  const [cooked, setCooked] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // While on, the cooked weight is the estimate from the factors; typing it turns it off.
  const [estimating, setEstimating] = useState(false);
  const [loading, setLoading] = useState(editingId !== undefined);

  // Editing: the recipe and the current values of its ingredients.
  useEffect(() => {
    if (editingId === undefined) return;
    let cancelled = false;
    loadFood(dbs, { origin: 'recipe', foodKey: editingId }).then(async (recipe) => {
      if (cancelled || recipe?.recipe == null) return;
      const foods = await Promise.all(
        recipe.recipe.ingredients.map((item) =>
          loadFood(dbs, { origin: item.origin, foodKey: item.foodKey }),
        ),
      );
      if (cancelled) return;
      setName(recipe.name);
      setServings(String(recipe.recipe.servings));
      setCooked(String(recipe.recipe.finalCookedGrams));
      setRows(
        recipe.recipe.ingredients.map((item, i) => ({
          origin: item.origin,
          foodKey: item.foodKey,
          name: foods[i]?.name ?? null,
          food: foods[i] ? { basis: foods[i].basis, values: foods[i].values } : null,
          amount: String(item.amount),
          factors: foods[i]?.cookingFactors ?? [],
          method: NO_FACTOR,
        })),
      );
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [editingId, dbs]);

  // The ingredient chosen in /ingredient comes back through its store.
  useFocusEffect(
    useCallback(() => {
      const food = useIngredientPick.getState().take();
      if (food === null || food.origin === 'recipe') return;
      const origin = food.origin;
      setRows((current) => [
        ...current,
        {
          origin,
          foodKey: food.foodKey,
          name: food.name,
          food: { basis: food.basis, values: food.values },
          amount: '',
          factors: food.cookingFactors,
          method: NO_FACTOR,
        },
      ]);
      setErrors((current) => ({ ...current, ingredients: '' }));
    }, []),
  );

  if (loading) return null;

  const errorText = (key?: string) => (key ? t(key as 'recipe.nameError') : undefined);
  const estimate = estimating
    ? recipeCookedEstimate(
        rows.map((row) => ({
          amount: positive(row.amount),
          food: row.food,
          factor: row.factors.find((f) => f.method === row.method)?.factor ?? null,
        })),
      )
    : null;
  // The estimate keeps its decimals for the values; the field shows it rounded.
  const cookedText = estimating
    ? estimate?.kind === 'estimated'
      ? String(estimate.grams)
      : ''
    : cooked;
  const cookedGrams = positive(cookedText);
  const servingCount = /^\d+$/.test(servings.trim()) ? Number(servings.trim()) : null;
  const complete =
    rows.length > 0 && cookedGrams !== null && rows.every((row) => positive(row.amount) !== null);
  const values = complete
    ? recipeValues(
        rows.map((row) => ({ amount: positive(row.amount) as number, food: row.food })),
        cookedGrams as number,
      )
    : null;

  function setAmount(index: number, amount: string) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, amount } : row)));
    setErrors((current) => ({ ...current, [`ingredients.${index}`]: '' }));
  }

  function setMethod(index: number, method: string) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, method } : row)));
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
    setErrors({});
  }

  function save() {
    const result = recipeFormSchema.safeParse({
      name,
      servings,
      finalCookedGrams: cookedText,
      ingredients: rows.map(({ origin, foodKey, amount }) => ({ origin, foodKey, amount })),
    });
    if (!result.success) {
      setErrors(
        Object.fromEntries(
          result.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        ),
      );
      return;
    }
    const id = saveRecipe(userDb, appEnv, { ...result.data, id: editingId });
    if (editingId !== undefined) {
      // Back to the recipe's detail below, which reads it again when it is in front.
      router.back();
      return;
    }
    router.replace({ pathname: '/food', params: { origin: 'recipe', key: id, date, meal } });
  }

  function remove() {
    if (editingId === undefined) return;
    removeRecipe(userDb, appEnv, editingId);
    showUndo(t('recipe.removed', { name }), () => restoreRecipe(userDb, appEnv, editingId));
    router.dismissTo('/today');
  }

  const unitOf = (row: Row) => (row.food?.basis === '100ml' ? 'ml' : 'g');

  return (
    <Screen
      withBackHeader
      title={t(editingId ? 'recipe.editTitle' : 'recipe.newTitle')}
      titleSize="display"
      subtitle={t('recipe.subtitle')}
      footer={
        <>
          <Button label={t('recipe.save')} onPress={save} />
          {editingId ? (
            <Button variant="danger" label={t('recipe.remove')} onPress={remove} />
          ) : null}
        </>
      }
    >
      <TextField
        label={t('recipe.name')}
        value={name}
        onChangeText={(value) => {
          setName(value);
          setErrors((current) => ({ ...current, name: '' }));
        }}
        error={errorText(errors.name)}
      />
      <View style={styles.pair}>
        <View style={styles.flex}>
          <TextField
            label={t('recipe.servings')}
            value={servings}
            onChangeText={(value) => {
              setServings(value);
              setErrors((current) => ({ ...current, servings: '' }));
            }}
            keyboardType="number-pad"
            error={errorText(errors.servings)}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label={t('recipe.cooked')}
            unit="g"
            value={
              estimating
                ? estimate?.kind === 'estimated'
                  ? String(Math.round(estimate.grams))
                  : ''
                : cooked
            }
            onChangeText={(value) => {
              setEstimating(false);
              setCooked(value);
              setErrors((current) => ({ ...current, finalCookedGrams: '' }));
            }}
            keyboardType="decimal-pad"
            error={errorText(errors.finalCookedGrams)}
          />
        </View>
      </View>
      {estimating ? (
        <>
          <AppText variant="footnote" tone="muted">
            {estimate?.kind === 'estimated'
              ? t('recipe.estimated')
              : estimate?.kind === 'ml'
                ? t('recipe.estimateMl')
                : t('recipe.estimatePending')}
          </AppText>
          {rows.some((row) => row.factors.length > 0) ? (
            <AppText variant="footnote" tone="muted">
              {t('recipe.estimateChoose')}
            </AppText>
          ) : null}
          {estimate?.kind === 'estimated' && estimate.unchanged.length > 0 ? (
            <AppText variant="footnote" tone="muted">
              {t('recipe.estimateUnchanged', {
                names: estimate.unchanged
                  .map((i) => rows[i].name ?? t('recipe.missingIngredient'))
                  .join(', '),
              })}
            </AppText>
          ) : null}
          <Button
            variant="ghost"
            label={t('recipe.estimateStop')}
            onPress={() => {
              setEstimating(false);
              setCooked(cookedGrams === null ? '' : String(Math.round(cookedGrams)));
            }}
          />
        </>
      ) : (
        <>
          <AppText variant="footnote" tone="muted">
            {t('recipe.cookedHint')}
          </AppText>
          <Button
            variant="secondary"
            label={t('recipe.estimate')}
            onPress={() => {
              setEstimating(true);
              setErrors((current) => ({ ...current, finalCookedGrams: '' }));
            }}
          />
        </>
      )}

      <Section title={t('recipe.ingredients')}>
        {rows.length > 0 ? (
          <Panel>
            {rows.map((row, index) => (
              <View
                key={`${row.origin}|${row.foodKey}|${index}`}
                style={[
                  styles.row,
                  index > 0 && { borderTopColor: colors.dividerSoft, borderTopWidth: 1 },
                ]}
              >
                <AppText variant="label" tone={row.name === null ? 'muted' : 'primary'}>
                  {row.name ?? t('recipe.missingIngredient')}
                </AppText>
                <View style={styles.pair}>
                  <View style={styles.flex}>
                    <TextField
                      label={t('recipe.rawAmount')}
                      unit={unitOf(row)}
                      value={row.amount}
                      onChangeText={(value) => setAmount(index, value)}
                      keyboardType="decimal-pad"
                      error={errorText(errors[`ingredients.${index}`])}
                    />
                  </View>
                  <View style={styles.removeIngredient}>
                    <Button
                      variant="ghost"
                      label={t('recipe.removeIngredient')}
                      accessibilityLabel={t('recipe.removeIngredientLabel', {
                        name: row.name ?? t('recipe.missingIngredient'),
                      })}
                      onPress={() => removeRow(index)}
                    />
                  </View>
                </View>
                {estimating && row.factors.length > 0 ? (
                  <CookingMethodPicker
                    accessibilityLabel={t('recipe.cookingMethodLabel', {
                      name: row.name ?? t('recipe.missingIngredient'),
                    })}
                    options={[
                      { value: NO_FACTOR, label: t('recipe.noFactor') },
                      ...row.factors.map((f) => ({ value: f.method, label: f.method })),
                    ]}
                    value={row.method}
                    onChange={(method) => setMethod(index, method)}
                  />
                ) : null}
              </View>
            ))}
          </Panel>
        ) : null}
        <Button
          variant="secondary"
          label={t('recipe.addIngredient')}
          onPress={() => router.push('/ingredient')}
        />
        {errors.ingredients ? (
          <AppText variant="footnote" tone="red">
            {errorText(errors.ingredients)}
          </AppText>
        ) : null}
      </Section>

      <Section title={t('recipe.preview')}>
        {values === null ? (
          <AppText variant="footnote" tone="muted">
            {t('recipe.previewPending')}
          </AppText>
        ) : (
          <>
            <AppText variant="body" tabular>
              {values.energyKcal === null
                ? t('recipe.previewNoKcal')
                : t('recipe.previewKcal', {
                    per100: formatKcal(values.energyKcal),
                    serving:
                      servingCount && servingCount > 0
                        ? formatKcal(
                            (values.energyKcal *
                              recipeServingGrams({
                                finalCookedGrams: cookedGrams as number,
                                servings: servingCount,
                              })) /
                              100,
                          )
                        : '—',
                    grams:
                      servingCount && servingCount > 0
                        ? formatNumber((cookedGrams as number) / servingCount)
                        : '—',
                  })}
            </AppText>
            {Object.values(values).some((value) => value === null) ? (
              <AppText variant="footnote" tone="muted">
                {t('recipe.previewNoData')}
              </AppText>
            ) : null}
          </>
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pair: {
    flexDirection: 'row',
    gap: space[3],
    alignItems: 'flex-end',
  },
  flex: {
    flex: 1,
  },
  row: {
    gap: space[2],
    paddingVertical: space[2],
  },
  removeIngredient: {
    minWidth: 96,
  },
});
