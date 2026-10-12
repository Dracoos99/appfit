import '@/i18n';

import { render, screen } from '@testing-library/react-native';

import { AdaptiveExplanation } from './adaptive-parts';
import type { Proposal } from './adaptive-proposal';

const counts = {
  windowStart: '2026-09-30',
  windowEnd: '2026-10-28',
  elapsedDays: 28,
  usableDays: 29,
  requiredUsableDays: 24,
  weighings: 15,
  requiredWeighings: 8,
};

describe('AdaptiveExplanation', () => {
  it('says what is missing, with what there is and what is needed', async () => {
    const proposal: Proposal = {
      status: 'insufficient',
      estimate: {
        status: 'insufficient',
        reasons: ['few_complete_days'],
        ...counts,
        usableDays: 12,
      },
    };
    await render(<AdaptiveExplanation proposal={proposal} />);

    expect(screen.getByText('Días completos con calorías: 12 de 24')).toBeOnTheScreen();
    expect(screen.getByText('Pesajes: 15 de 8 (2 por semana)')).toBeOnTheScreen();
    expect(screen.getAllByText('Falta')).toHaveLength(1);
    expect(screen.getAllByText('Listo')).toHaveLength(2);
  });

  it('explains each step of the estimate and the new target', async () => {
    const proposal = {
      status: 'proposal',
      currentTargetKcal: 2400,
      built: { data: { targetKcal: 2469 } },
      estimate: {
        status: 'ok',
        ...counts,
        meanIntakeKcal: 2300,
        trendStartKg: 80,
        trendEndKg: 78.8,
        trendChangeKg: -1.2,
        observedTdee: 2630,
        smoothedTdee: 2469,
        newTdee: 2469,
        capped: false,
      },
    } as unknown as Proposal;
    await render(<AdaptiveExplanation proposal={proposal} />);

    expect(screen.getByText('2,300 kcal')).toBeOnTheScreen();
    expect(screen.getByText('2,630 kcal')).toBeOnTheScreen();
    expect(screen.getByText('De 80 kg a 78.8 kg en 28 días.')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'De 2,400 kcal a 2,469 kcal, con el mismo tipo de objetivo, ritmo y macros.',
      ),
    ).toBeOnTheScreen();
  });
});
