import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import type { LocalDate } from '@/calc/types';
import { formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import { AppText } from '../app-text';
import { ChartHeader, TimeAxis } from './chart-parts';
import { scale, timeLabels, valueAxis } from './chart-scale';

const HEIGHT = 168;
const AXIS_WIDTH = 40;
const TOP = 8;
const BOTTOM = 8;

export type LinePoint = { date: LocalDate; value: number | null; line: number };

type Props = {
  title: string;
  /** What stretch has data, under the title. */
  subtitle?: string;
  /** The most recent value with its unit, large at the right of the title (rule 46). */
  latest: string;
  latestLabel?: string;
  /** Shown on top of the value axis (rule 46). */
  unit: string;
  points: readonly LinePoint[];
  months: readonly string[];
  /** What a screen reader says instead of the drawing. */
  accessibilityLabel: string;
  /** Only for tests; on the phone the chart takes its width from the layout. */
  width?: number;
};

/**
 * The trend line over the raw values (Chart guide): raw values thin behind, a halo in the
 * card color, the line that is read, and its last point. The axis follows the line.
 */
export function LineChart(props: Props) {
  const { colors } = useTheme();
  const [measured, setMeasured] = useState(0);
  const width = props.width ?? measured;
  const plotWidth = Math.max(0, width - AXIS_WIDTH);

  const axis = valueAxis({
    read: props.points.map((p) => p.line),
    detail: props.points.flatMap((p) => (p.value === null ? [] : [p.value])),
  });
  const x = (index: number) =>
    AXIS_WIDTH +
    (props.points.length <= 1 ? plotWidth : (index / (props.points.length - 1)) * plotWidth);
  const y = (value: number) => scale(value, axis, [HEIGHT - BOTTOM, TOP]);
  const linePath = props.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.line).toFixed(1)}`)
    .join(' ');
  const last = props.points[props.points.length - 1];

  return (
    <View style={styles.chart}>
      <ChartHeader
        title={props.title}
        subtitle={props.subtitle}
        latest={props.latest}
        latestLabel={props.latestLabel}
      />
      <View
        onLayout={(event: LayoutChangeEvent) => setMeasured(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={props.accessibilityLabel}
      >
        <AppText variant="caption" tone="muted" style={styles.unit}>
          {props.unit}
        </AppText>
        {width > 0 && last ? (
          <View style={{ height: HEIGHT }}>
            <Svg width={width} height={HEIGHT}>
              {axis.ticks.map((tick) => (
                <Line
                  key={tick}
                  x1={AXIS_WIDTH}
                  x2={width}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={colors.chartGrid}
                  strokeWidth={1}
                />
              ))}
              {/* Raw values beyond the axis fall outside the drawing: a spike never flattens the line. */}
              {props.points.map((p, i) =>
                p.value === null ? null : (
                  <Circle key={p.date} cx={x(i)} cy={y(p.value)} r={2} fill={colors.chartDetail} />
                ),
              )}
              <Path
                d={linePath}
                stroke={colors.sheet}
                strokeWidth={5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Path
                d={linePath}
                stroke={colors.chartLine}
                strokeWidth={2.25}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Circle
                cx={x(props.points.length - 1)}
                cy={y(last.line)}
                r={4}
                fill={colors.chartLine}
              />
            </Svg>
            {axis.ticks.map((tick) => (
              <AppText
                key={tick}
                variant="caption"
                tone="muted"
                tabular
                style={[styles.tick, { top: y(tick) - 9 }]}
              >
                {formatNumber(tick, 2)}
              </AppText>
            ))}
          </View>
        ) : null}
        <TimeAxis
          labels={timeLabels(
            props.points.map((p) => p.date),
            props.months,
          )}
          count={props.points.length}
          offset={AXIS_WIDTH}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    gap: space[3],
  },
  unit: {
    paddingBottom: space[1],
  },
  tick: {
    position: 'absolute',
    left: 0,
    width: AXIS_WIDTH - space[1],
    textAlign: 'right',
  },
});
