import '@/i18n';

import { render, screen } from '@testing-library/react-native';

import { OctagonPanel } from './octagon-panel';
import type { OctagonInput } from './octagons';

const product = (values: Partial<OctagonInput['values']>, extra: Partial<OctagonInput> = {}) => ({
  basis: '100g' as const,
  needsPreparation: false,
  values: { sodiumMg: null, sugarsG: null, satFatG: null, ...values },
  ...extra,
});

describe('OctagonPanel', () => {
  it('draws one octagon per warning, with its words for screen readers', async () => {
    await render(<OctagonPanel food={product({ sodiumMg: 650, sugarsG: 12, satFatG: 1 })} />);

    expect(screen.getByLabelText('Alto en sodio')).toBeOnTheScreen();
    expect(screen.getByLabelText('Alto en azúcar')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Alto en grasas saturadas')).not.toBeOnTheScreen();
    expect(
      screen.getByText('Calculado por AppFit con los datos de la etiqueta.'),
    ).toBeOnTheScreen();
  });

  it('says which values are missing instead of hiding the octagon', async () => {
    await render(<OctagonPanel food={product({ sodiumMg: 120 })} />);

    expect(
      screen.getByText('Sin datos para calcular: azúcar y grasas saturadas.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/No supera/)).not.toBeOnTheScreen();
  });

  it('says when no limit is reached', async () => {
    await render(<OctagonPanel food={product({ sodiumMg: 120, sugarsG: 1, satFatG: 1 })} />);

    expect(screen.getByText('No supera ningún límite de la ley de octógonos.')).toBeOnTheScreen();
  });

  it('explains why a product to prepare has no octagons', async () => {
    await render(<OctagonPanel food={product({ sugarsG: 80 }, { needsPreparation: true })} />);

    expect(screen.queryByLabelText('Alto en azúcar')).not.toBeOnTheScreen();
    expect(screen.getByText(/lo evalúa ya preparado/)).toBeOnTheScreen();
  });
});
