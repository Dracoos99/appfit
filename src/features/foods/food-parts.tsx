import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { SegmentedControl } from '@/components/segmented-control';
import { Panel } from '@/components/surfaces';
import { Tag } from '@/components/tag';
import { TextField } from '@/components/text-field';
import type { Origin } from '@/db/diary-repository';
import type { NutrientKey, NutritionValues } from '@/features/diary/nutrition';
import { AMOUNT_SHORTCUTS } from '@/features/diary/portion';
import { formatKcal, formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import type { FoodDetail, Serving } from './food-detail';
import { confidenceKey, isHighVariability, provenanceNote, usdaCompleted } from './food-labels';
import { OffAttribution } from './off-attribution';

type FactsProps = {
  origin: Origin;
  quality: string | null;
  /** Only for a food read from its database; a saved entry has its copy instead. */
  detail?: Pick<
    FoodDetail,
    'source' | 'groupCode' | 'provenance' | 'energyKcalMin' | 'energyKcalMax'
  > & { linked?: FoodDetail['linked'] };
};

/** Where the values come from and how far to trust them (docs/02 §2). */
export function FoodFacts({ origin, quality, detail }: FactsProps) {
  const { t } = useTranslation();
  const label = confidenceKey({ origin, quality });
  const note = detail ? provenanceNote(detail) : null;
  const min = detail?.energyKcalMin ?? null;
  const max = detail?.energyKcalMax ?? null;

  return (
    <View style={styles.facts}>
      {label ? (
        <View style={styles.tags}>
          <Tag label={t(label)} />
        </View>
      ) : null}
      {detail ? (
        <AppText variant="footnote" tone="secondary">
          {t(`food.source_${detail.source}`)}
        </AppText>
      ) : null}
      {quality === 'menu_estimate' && min !== null && max !== null ? (
        <AppText variant="footnote" tone="secondary" tabular>
          {t('food.menuRange', { min: formatKcal(min), max: formatKcal(max) })}
        </AppText>
      ) : null}
      {isHighVariability(min, max) ? (
        <AppText variant="footnote" tone="secondary">
          {t('food.highVariability')}
        </AppText>
      ) : null}
      {note?.kind === 'imputed' ? (
        <AppText variant="footnote" tone="muted">
          {t('food.imputed', { origin: note.origin })}
        </AppText>
      ) : null}
      {note?.kind === 'lab' ? (
        <AppText variant="footnote" tone="muted">
          {t('food.labAnalysis')}
        </AppText>
      ) : null}
      {detail?.provenance?.recipe_source ? (
        <AppText variant="footnote" tone="secondary">
          {t('food.recipeSource', { source: detail.provenance.recipe_source })}
        </AppText>
      ) : null}
      {detail && usdaCompleted(detail.provenance).length > 0 ? (
        <AppText variant="footnote" tone="muted">
          {t('food.usdaCompleted', {
            nutrients: usdaCompleted(detail.provenance)
              .map((key) => t(`nutrients.${key}`).toLowerCase())
              .join(', '),
          })}
        </AppText>
      ) : null}
      {detail?.linked ? (
        <AppText variant="footnote" tone="secondary">
          {detail.linked.name === null
            ? t('food.linkedMissing')
            : t('food.linkedValues', {
                name: detail.linked.name,
                quality: detail.linked.quality
                  ? t(`food.quality_${detail.linked.quality}` as 'food.quality_table')
                  : t('food.source_tpca'),
              })}
        </AppText>
      ) : null}
      {origin === 'off' ? <OffAttribution /> : null}
    </View>
  );
}

const ROWS: { key: NutrientKey; unit: 'kcal' | 'g' | 'mg' }[] = [
  { key: 'energyKcal', unit: 'kcal' },
  { key: 'proteinG', unit: 'g' },
  { key: 'fatG', unit: 'g' },
  { key: 'carbsTotalG', unit: 'g' },
  { key: 'fiberG', unit: 'g' },
  { key: 'sugarsG', unit: 'g' },
  { key: 'satFatG', unit: 'g' },
  { key: 'sodiumMg', unit: 'mg' },
];

/** The values for the chosen amount; a missing one says «Sin dato», never 0. */
export function NutrientTable({ title, values }: { title: string; values: NutritionValues }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const show = (value: number | null, unit: 'kcal' | 'g' | 'mg') => {
    if (value === null) return t('common.noData');
    if (unit === 'kcal') return t('common.kcal', { value: formatKcal(value) });
    if (unit === 'mg') return t('common.mg', { value: formatNumber(value) });
    return t('common.grams', { value: formatNumber(value, 1) });
  };

  return (
    <Panel>
      <AppText variant="headline" accessibilityRole="header">
        {title}
      </AppText>
      <View>
        {ROWS.map(({ key, unit }) => (
          <View key={key} style={[styles.row, { borderTopColor: colors.dividerSoft }]}>
            <AppText variant="body" tone="secondary" style={styles.flex}>
              {t(`nutrients.${key}`)}
            </AppText>
            <AppText
              variant="body"
              tone={values[key] === null ? 'muted' : 'primary'}
              tabular
              style={styles.value}
            >
              {show(values[key], unit)}
            </AppText>
          </View>
        ))}
      </View>
    </Panel>
  );
}

type AmountProps = {
  basis: '100g' | '100ml';
  text: string;
  onChangeText: (text: string) => void;
  amount: number | null;
  servings: Serving[];
};

/** Grams or milliliters, typed or chosen from the shortcuts and the food's servings. */
export function AmountField({ basis, text, onChangeText, amount, servings }: AmountProps) {
  const { t } = useTranslation();
  const unit = basis === '100ml' ? 'ml' : 'g';
  const amountText = (value: number) =>
    basis === '100ml'
      ? t('diary.amountMl', { value: formatNumber(value, 1) })
      : t('diary.amountGrams', { value: formatNumber(value, 1) });

  return (
    <View style={styles.amount}>
      <TextField
        label={t('food.amount')}
        unit={unit}
        value={text}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        hint={t('food.amountHint')}
        error={amount === null ? t('food.amountError') : undefined}
        selectTextOnFocus
      />
      <SegmentedControl
        accessibilityLabel={t('food.shortcuts')}
        options={AMOUNT_SHORTCUTS.map((value) => ({
          value: String(value),
          label: amountText(value),
        }))}
        value={amount === null ? null : String(amount)}
        onChange={onChangeText}
      />
      {servings.length > 0 ? (
        <View style={styles.servings}>
          <AppText variant="label" tone="secondary">
            {t('food.servings')}
          </AppText>
          {servings.map((serving) => (
            <Button
              key={serving.label}
              variant="secondary"
              label={`${serving.label} · ${amountText(serving.grams)}`}
              onPress={() => onChangeText(String(serving.grams))}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: {
    gap: space[2],
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space[3],
    borderTopWidth: 1,
    paddingVertical: space[2],
  },
  flex: {
    flex: 1,
  },
  value: {
    textAlign: 'right',
  },
  amount: {
    gap: space[3],
  },
  servings: {
    gap: space[2],
  },
});
