import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ProfileInput } from '@/calc';

import { buildGoal } from './goal-builder';
import { GoalBlocked, GoalExplanation, GoalHero, MacroStats } from './goal-display';
import { viewFromBuilt } from './goal-view';

function viewFor(profile: ProfileInput, ratePct: number) {
  const built = buildGoal(
    profile,
    { type: 'deficit', ratePct },
    { mode: 'auto', proteinGPerKg: null },
    '2026-10-11',
  );
  if (built.status !== 'ok') throw new Error('expected ok');
  return viewFromBuilt(built, profile);
}

// Case D of docs/03 §8: the cap and then the 1 200 kcal floor change the requested deficit.
const CASE_D = viewFor(
  {
    sex: 'female',
    birthDate: '1981-01-01',
    heightCm: 155,
    weightKg: 55,
    bodyFatPct: null,
    activityLevel: 'sedentary',
  },
  1.0,
);

describe('goal display', () => {
  it('shows the target in Peruvian format and the real rate after the limits', async () => {
    await render(<GoalHero view={CASE_D} />);

    expect(screen.getByText('1,200')).toBeOnTheScreen();
    expect(
      screen.getByText('Pérdida estimada: 0.14 kg por semana (0.26 % de tu peso).'),
    ).toBeOnTheScreen();
  });

  it('explains every limit that changed the goal', async () => {
    await render(<GoalExplanation view={CASE_D} />);

    expect(screen.getByText(/supera el 25 % de tu gasto diario/)).toBeOnTheScreen();
    expect(screen.getByText(/mínimo seguro de 1,200 kcal, así que se subió/)).toBeOnTheScreen();
    expect(screen.getByText('1,133 kcal')).toBeOnTheScreen(); // BMR 1132.75
    expect(screen.getByText('1,359 kcal')).toBeOnTheScreen(); // TDEE 1359.3
  });

  it('notes a target below the BMR without blocking (case G)', async () => {
    const caseG = viewFor(
      {
        sex: 'male',
        birthDate: '1986-01-01',
        heightCm: 175,
        weightKg: 120,
        bodyFatPct: null,
        activityLevel: 'sedentary',
      },
      0.5,
    );
    await render(<GoalExplanation view={caseG} />);

    expect(screen.getByText(/por debajo de tu tasa metabólica basal/)).toBeOnTheScreen();
  });

  it('shows the macros in grams', async () => {
    await render(<MacroStats view={CASE_D} />);

    expect(screen.getByText('110 g')).toBeOnTheScreen(); // protein
  });

  it('explains a block and offers the allowed goals (case F)', async () => {
    const onChoose = jest.fn();
    await render(
      <GoalBlocked
        reason="underweight"
        bmi={16.53}
        allowedGoals={['maintenance', 'surplus']}
        onChoose={onChoose}
      />,
    );

    expect(screen.getByText(/índice de masa corporal es 16.5, menor que 18.5/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ganar músculo' }));
    expect(onChoose).toHaveBeenCalledWith('surplus');
  });
});
