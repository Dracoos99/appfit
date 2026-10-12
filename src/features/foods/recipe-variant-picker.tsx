import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { SegmentedControl } from '@/components/segmented-control';
import { space } from '@/theme';

export type RecipeVariant = { source_id: string; label: string };

/**
 * A standard recipe measured with two cups (F6-12): each variant is a recipe of its own,
 * with its own values, so choosing one opens it.
 */
export function RecipeVariantPicker({
  variants,
  current,
  onChange,
}: {
  variants: readonly RecipeVariant[];
  current: string;
  onChange: (sourceId: string) => void;
}) {
  const { t } = useTranslation();
  if (variants.length < 2) return null;
  return (
    <View style={styles.picker}>
      <AppText variant="label" tone="secondary">
        {t('food.recipeVariant')}
      </AppText>
      <SegmentedControl
        accessibilityLabel={t('food.recipeVariant')}
        options={variants.map((variant) => ({ value: variant.source_id, label: variant.label }))}
        value={current}
        onChange={onChange}
      />
      <AppText variant="footnote" tone="muted">
        {t('food.recipeVariantHint')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: {
    gap: space[2],
  },
});
