import { render, screen } from '@testing-library/react-native';

import { addDays } from '@/features/diary/dates';

import { BarChart } from './bar-chart';
import { LineChart } from './line-chart';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

describe('LineChart', () => {
  it('draws a year of weights with three time labels and the latest value', async () => {
    const points = Array.from({ length: 365 }, (_, i) => ({
      date: addDays('2025-10-13', i),
      value: i % 3 === 0 ? 80 - i / 50 + (i === 99 ? 9 : 0) : null, // one spike
      line: 80 - i / 50,
    }));
    await render(
      <LineChart
        title="Peso"
        latest="72.7 kg"
        unit="kg"
        points={points}
        months={MONTHS}
        accessibilityLabel="Tendencia del peso"
        width={320}
      />,
    );

    expect(screen.getByText('72.7 kg')).toBeOnTheScreen();
    expect(screen.getByText('kg')).toBeOnTheScreen();
    for (const label of ['oct 2025', 'abr 2026', 'oct 2026']) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
    // Two or three grid labels, none of them for the spike at 87 kg.
    const ticks = screen.getAllByText(/^\d+(\.\d+)?$/);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks.length).toBeLessThanOrEqual(3);
    expect(screen.queryByText('86')).not.toBeOnTheScreen();
  });

  it('draws a week', async () => {
    const points = [80, 79.6, 80.2, 79.9, 79.5, 79.7, 79.4].map((value, i) => ({
      date: addDays('2026-10-06', i),
      value,
      line: 80 - i * 0.05,
    }));
    await render(
      <LineChart
        title="Peso"
        latest="79.7 kg"
        unit="kg"
        points={points}
        months={MONTHS}
        accessibilityLabel="Tendencia del peso"
        width={320}
      />,
    );
    expect(screen.getByText('6 oct')).toBeOnTheScreen();
    expect(screen.getByText('9 oct')).toBeOnTheScreen();
    expect(screen.getByText('12 oct')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tendencia del peso')).toBeOnTheScreen();
  });
});

describe('BarChart', () => {
  it('draws the kcal of a week with the goal line labelled on the chart', async () => {
    const bars = [1800, 2100, null, 1650, 1900, 2400, 1700].map((value, i) => ({
      date: addDays('2026-10-06', i),
      value,
      partial: i === 1,
    }));
    await render(
      <BarChart
        title="Calorías"
        unit="kcal"
        bars={bars}
        goal={1800}
        goalLabel="Objetivo 1,800"
        legend="Con contorno: día parcial."
        months={MONTHS}
        accessibilityLabel="Calorías por día"
        width={320}
      />,
    );
    expect(screen.getByText('Objetivo 1,800')).toBeOnTheScreen();
    expect(screen.getByText('Con contorno: día parcial.')).toBeOnTheScreen();
    expect(screen.getByText('6 oct')).toBeOnTheScreen();
    expect(screen.getByText('0')).toBeOnTheScreen();
    const ticks = screen.getAllByText(/^[\d,]+$/);
    expect(ticks.length).toBeLessThanOrEqual(3);
  });
});
