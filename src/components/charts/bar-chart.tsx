import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';

import type { LocalDate } from '@/calc/types';
import { formatNumber } from '@/i18n/format';
import { space, useTheme } from '@/theme';

import { AppText } from '../app-text';
import { ChartHeader, TimeAxis } from './chart-parts';
import { scale, timeLabels, valueAxis } from './chart-scale';

const HEIGHT = 156;
const AXIS_WIDTH = 44;
const TOP = 8;

export type Bar = {
  date: LocalDate;
  /** null: nothing logged that day (no bar). */
  value: number | null;
  /** Some entry lacks the value: drawn as an outline, never as if it were complete. */
  partial: boolean;
};

type Props = {
  title: string;
  subtitle?: string;
  latest?: string;
  latestLabel?: string;
  unit: string;
  bars: readonly Bar[];
  /** The goal line, labelled on the chart (rule 50). */
  goal: number | null;
  goalLabel?: string;
  /** The legend under the chart (rule 50). */
  legend?: string;
  months: readonly string[];
  accessibilityLabel: string;
  width?: number;
};

/** Bars of a week with the goal line. Going over the goal is not painted red (rule 49). */
export function BarChart(props: Props) {
  const { colors } = useTheme();
  const [measured, setMeasured] = useState(0);
  const width = props.width ?? measured;
  const plotWidth = Math.max(0, width - AXIS_WIDTH);
  const slot = props.bars.length === 0 ? 0 : plotWidth / props.bars.length;
  const barWidth = Math.min(28, slot * 0.6);

  const axis = valueAxis({
    read: props.bars.flatMap((b) => (b.value === null ? [] : [b.value])),
    include: props.goal,
    fromZero: true,
  });
  const y = (value: number) => scale(value, axis, [HEIGHT, TOP]);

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
        {width > 0 ? (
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
              {props.bars.map((bar, i) => {
                if (bar.value === null || bar.value <= 0) return null;
                const top = y(bar.value);
                const x = AXIS_WIDTH + i * slot + (slot - barWidth) / 2;
                return (
                  <Rect
                    key={bar.date}
                    x={x}
                    y={top}
                    width={barWidth}
                    height={HEIGHT - top}
                    rx={4}
                    fill={bar.partial ? colors.chartHighlight : colors.chartBar}
                    stroke={colors.chartBar}
                    strokeWidth={bar.partial ? 1.5 : 0}
                  />
                );
              })}
              {props.goal !== null ? (
                <Line
                  x1={AXIS_WIDTH}
                  x2={width}
                  y1={y(props.goal)}
                  y2={y(props.goal)}
                  stroke={colors.chartLine}
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
              ) : null}
            </Svg>
            {axis.ticks.map((tick) => (
              <AppText
                key={tick}
                variant="caption"
                tone="muted"
                tabular
                style={[styles.tick, { top: y(tick) - 9 }]}
              >
                {formatNumber(tick)}
              </AppText>
            ))}
            {props.goal !== null && props.goalLabel ? (
              <AppText
                variant="caption"
                tone="secondary"
                tabular
                style={[styles.goalLabel, { top: Math.max(0, y(props.goal) - 20) }]}
              >
                {props.goalLabel}
              </AppText>
            ) : null}
          </View>
        ) : null}
        <TimeAxis
          labels={timeLabels(
            props.bars.map((b) => b.date),
            props.months,
          )}
          count={props.bars.length}
          offset={AXIS_WIDTH}
          slots
        />
      </View>
      {props.legend ? (
        <AppText variant="footnote" tone="muted">
          {props.legend}
        </AppText>
      ) : null}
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
  goalLabel: {
    position: 'absolute',
    right: 0,
  },
});
