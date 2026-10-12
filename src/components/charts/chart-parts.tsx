import { StyleSheet, View } from 'react-native';

import { space } from '@/theme';

import { AppText } from '../app-text';

/** Title and subtitle on the left, the most recent value large on the right (rule 46). */
export function ChartHeader(props: {
  title: string;
  subtitle?: string;
  latest?: string;
  latestLabel?: string;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.titles}>
        <AppText variant="headline" accessibilityRole="header">
          {props.title}
        </AppText>
        {props.subtitle ? (
          <AppText variant="footnote" tone="secondary">
            {props.subtitle}
          </AppText>
        ) : null}
      </View>
      {props.latest ? (
        <View style={styles.latest}>
          <AppText variant="title" tabular>
            {props.latest}
          </AppText>
          {props.latestLabel ? (
            <AppText variant="caption" tone="muted">
              {props.latestLabel}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const LABEL_WIDTH = 80;

/** Three time labels at most, under the plot (rule 47): first, middle and last. */
export function TimeAxis(props: {
  labels: { index: number; label: string }[];
  /** How many points or bars share the width. */
  count: number;
  /** Width of the value axis on the left. */
  offset: number;
  /** Bars are centered in their slot; line points sit on the ends. */
  slots?: boolean;
}) {
  const position = (index: number) =>
    props.slots
      ? ((index + 0.5) / props.count) * 100
      : props.count <= 1
        ? 100
        : (index / (props.count - 1)) * 100;
  return (
    <View style={[styles.time, { marginLeft: props.offset }]}>
      {props.labels.map(({ index, label }, i) => {
        const pct = position(index);
        const first = i === 0 && !props.slots;
        const last = i === props.labels.length - 1 && props.labels.length > 1 && !props.slots;
        return (
          <AppText
            key={label}
            variant="caption"
            tone="muted"
            tabular
            style={[
              styles.timeLabel,
              first
                ? { left: 0, textAlign: 'left' }
                : last
                  ? { right: 0, textAlign: 'right' }
                  : { left: `${pct}%`, marginLeft: -LABEL_WIDTH / 2, textAlign: 'center' },
            ]}
          >
            {label}
          </AppText>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  latest: {
    alignItems: 'flex-end',
  },
  time: {
    height: 20,
    marginTop: space[1],
  },
  timeLabel: {
    position: 'absolute',
    top: 0,
    width: LABEL_WIDTH,
  },
});
