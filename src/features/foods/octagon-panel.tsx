import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { fontFamily, space, useTheme } from '@/theme';

import { OCTAGON_NUTRIENTS, octagons, type OctagonInput, type OctagonNutrient } from './octagons';

const SIZE = 88;
// A regular octagon in a 100 × 100 box, flat on top as in the official symbol.
const POINTS = '29.3,2 70.7,2 98,29.3 98,70.7 70.7,98 29.3,98 2,70.7 2,29.3';

/** One warning: the dark octagon with its legend, as Ley 30021 draws it. */
function Octagon({ nutrient }: { nutrient: OctagonNutrient }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View
      style={styles.octagon}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t(`octagons.high_${nutrient}`)}
    >
      <Svg width={SIZE} height={SIZE} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Polygon
          points={POINTS}
          fill={colors.chrome}
          stroke={colors.onDark}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      </Svg>
      {/* The official legend is in capitals; it is a legal symbol, not app text. */}
      <AppText variant="caption" style={[styles.legend, { color: colors.onDark }]}>
        {t('octagons.highIn')}
      </AppText>
      <AppText variant="caption" style={[styles.nutrient, { color: colors.onDark }]}>
        {t(`octagons.legend_${nutrient}`)}
      </AppText>
    </View>
  );
}

/**
 * The octagons a product's label values would carry (docs/02 §4), calculated by the app.
 * A missing value is said, never read as "no warning".
 */
export function OctagonPanel({ food }: { food: OctagonInput }) {
  const { t } = useTranslation();
  const result = octagons(food);

  if (food.needsPreparation) {
    return (
      <AppText variant="footnote" tone="secondary">
        {t('octagons.toPrepare')}
      </AppText>
    );
  }

  const high = OCTAGON_NUTRIENTS.filter((n) => result[n] === 'high');
  const unknown = OCTAGON_NUTRIENTS.filter((n) => result[n] === 'unknown');
  const list = (nutrients: OctagonNutrient[]) => {
    const names = nutrients.map((n) => t(`octagons.name_${n}`));
    return names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(', ')} ${t('octagons.and')} ${names[names.length - 1]}`;
  };

  return (
    <View style={styles.panel}>
      {high.length > 0 ? (
        <>
          <View style={styles.row}>
            {high.map((nutrient) => (
              <Octagon key={nutrient} nutrient={nutrient} />
            ))}
          </View>
          <AppText variant="caption" tone="secondary" style={styles.avoid}>
            {t('octagons.avoid')}
          </AppText>
        </>
      ) : unknown.length === 0 ? (
        <AppText variant="footnote" tone="secondary">
          {t('octagons.none')}
        </AppText>
      ) : null}
      {unknown.length > 0 ? (
        <AppText variant="footnote" tone="muted">
          {t('octagons.missing', { nutrients: list(unknown) })}
        </AppText>
      ) : null}
      <AppText variant="footnote" tone="muted">
        {t('octagons.calculated')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: space[2],
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
  },
  octagon: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space[2],
  },
  legend: {
    fontFamily: fontFamily[700],
    textAlign: 'center',
  },
  nutrient: {
    fontFamily: fontFamily[700],
    textAlign: 'center',
  },
  avoid: {
    fontFamily: fontFamily[600],
  },
});
