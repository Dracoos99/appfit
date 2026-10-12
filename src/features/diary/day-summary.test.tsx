import '@/i18n';

import { render, screen } from '@testing-library/react-native';

import { DaySummary } from './day-summary';
import { NUTRIENT_KEYS, type NutritionValues, type ValuedEntry } from './nutrition';

const noValues = Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, null])) as NutritionValues;
const GOAL = { targetKcal: 2000, proteinG: 120, fatG: 60, carbsG: 230 };

// 200 g of a food with every macro, plus a quick entry with kcal only.
const rice: ValuedEntry = {
  ...noValues,
  basis: '100g',
  amount: 200,
  energyKcal: 100,
  proteinG: 10,
  fatG: 5,
  carbsTotalG: 20,
};
const quick: ValuedEntry = { ...noValues, basis: 'entry', amount: null, energyKcal: 300 };

describe('DaySummary', () => {
  it('adds kcal and leaves what is left of the goal', async () => {
    await render(<DaySummary entries={[rice]} goal={GOAL} />);

    expect(screen.getByText('200')).toBeOnTheScreen();
    expect(screen.getByText('Te quedan 1,800 kcal.')).toBeOnTheScreen();
    expect(screen.getByText('20 de 120 g')).toBeOnTheScreen();
    expect(screen.queryByText('Parcial')).not.toBeOnTheScreen();
  });

  it('marks a macro as partial when an entry lacks it, never adding the gap as zero', async () => {
    await render(<DaySummary entries={[rice, quick]} goal={GOAL} />);

    // Energy is complete: both entries have it.
    expect(screen.getByText('500')).toBeOnTheScreen();
    expect(screen.getByText('Te quedan 1,500 kcal.')).toBeOnTheScreen();
    // Protein, fat and carbs come only from the rice and are flagged.
    expect(screen.getByText('20 de 120 g')).toBeOnTheScreen();
    expect(screen.getByText('10 de 60 g')).toBeOnTheScreen();
    expect(screen.getByText('40 de 230 g')).toBeOnTheScreen();
    expect(screen.getAllByText('Parcial')).toHaveLength(3);
    expect(screen.getByText(/algún alimento del día no trae este dato/)).toBeOnTheScreen();
  });

  it('says «Sin dato» when no entry has the value', async () => {
    await render(<DaySummary entries={[quick]} goal={GOAL} />);

    expect(screen.getAllByText('Sin dato')).toHaveLength(3);
    expect(screen.queryByText('Parcial')).not.toBeOnTheScreen();
  });

  it('says calmly how far over the goal the day went', async () => {
    const big: ValuedEntry = { ...quick, energyKcal: 2120 };
    await render(<DaySummary entries={[big]} goal={GOAL} />);

    expect(screen.getByText('120 kcal sobre tu objetivo.')).toBeOnTheScreen();
  });
});
