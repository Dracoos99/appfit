import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChevronRightIcon } from '@/components/icons';
import { Tag } from '@/components/tag';
import type { SearchItem } from '@/features/diary/search';
import { formatKcal } from '@/i18n/format';
import { layout, space, useTheme } from '@/theme';
import { useReducedMotion } from '@/theme/use-reduced-motion';

import { isFoodGroupCode } from './food-groups';

/** "Verduras, hortalizas y derivados · 17 kcal por 100 g"; the brand for a product. */
export function describeFood(t: TFunction, food: SearchItem): string {
  const group = isFoodGroupCode(food.groupCode) ? t(`foodGroups.${food.groupCode}`) : food.brand;
  // A missing value is "sin dato", never 0 (CLAUDE.md, domain rules).
  const energy =
    food.energyKcal === null
      ? t('foodSearch.energyMissing')
      : t(food.basis === '100ml' ? 'foodSearch.energyPer100ml' : 'foodSearch.energyPer100g', {
          value: formatKcal(food.energyKcal),
        });
  return group ? `${group} · ${energy}` : energy;
}

/** A food in the search: name, group or brand, kcal per 100 and the menu estimate label. */
export function FoodRow({ item, onPress }: { item: SearchItem; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.dividerSoft },
        pressed && {
          backgroundColor: colors.inkWash,
          transform: reducedMotion ? [] : [{ scale: 0.98 }],
        },
      ]}
    >
      <View style={styles.texts}>
        <AppText variant="body">{item.name}</AppText>
        <AppText variant="footnote" tone="muted" tabular>
          {describeFood(t, item)}
        </AppText>
        {item.quality === 'menu_estimate' ? (
          <View style={styles.tag}>
            <Tag label={t('search.menuEstimate')} />
          </View>
        ) : null}
      </View>
      <ChevronRightIcon color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: layout.tap,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingVertical: space[3],
    borderBottomWidth: 1,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  tag: {
    flexDirection: 'row',
    marginTop: space[1],
  },
});
