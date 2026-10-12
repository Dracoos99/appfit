import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from './button';
import { EmptyState } from './empty-state';
import { PlusIcon } from './icons';
import { SwitchRow } from './switch-row';
import { TabBar } from './tab-bar';
import { Tag } from './tag';
import { UndoBar, useUndo } from './undo-bar';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const withSafeArea = (element: ReactElement) => (
  <SafeAreaProvider initialMetrics={METRICS}>{element}</SafeAreaProvider>
);

describe('Tag', () => {
  it('shows its word', async () => {
    await render(<Tag label="Estimado de menú" />);
    expect(screen.getByText('Estimado de menú')).toBeOnTheScreen();
  });
});

describe('EmptyState', () => {
  it('says what is going on and offers the next step', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        icon={<PlusIcon color="#000" size={24} />}
        title="Aún no registras nada"
        text="Agrega lo que comiste en cada comida."
        action={<Button label="Agregar al desayuno" onPress={onPress} />}
      />,
    );

    expect(screen.getByText('Aún no registras nada')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Agregar al desayuno' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('SwitchRow', () => {
  it('toggles from the whole row', async () => {
    const onChange = jest.fn();
    await render(<SwitchRow label="Día completo" value={false} onChange={onChange} />);

    await fireEvent.press(screen.getByRole('switch', { name: 'Día completo' }));

    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('TabBar', () => {
  it('marks the current section and moves to another one', async () => {
    const goProfile = jest.fn();
    await render(
      withSafeArea(
        <TabBar
          items={[
            { key: 'today', label: 'Hoy', icon: () => null, selected: true, onPress: jest.fn() },
            {
              key: 'profile',
              label: 'Perfil',
              icon: () => null,
              selected: false,
              onPress: goProfile,
            },
          ]}
        />,
      ),
    );

    expect(screen.getByRole('tab', { name: 'Hoy' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Perfil' }));
    expect(goProfile).toHaveBeenCalled();
  });
});

describe('UndoBar', () => {
  afterEach(async () => {
    await act(async () => useUndo.getState().hide());
  });

  it('offers «Deshacer» after an action and runs it once', async () => {
    const undo = jest.fn();
    await render(withSafeArea(<UndoBar undoLabel="Deshacer" />));

    await act(async () => useUndo.getState().show('Se quitó Pan francés.', undo));
    expect(screen.getByText('Se quitó Pan francés.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Deshacer' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Se quitó Pan francés.')).not.toBeOnTheScreen();
  });

  it('goes away by itself after a few seconds', async () => {
    jest.useFakeTimers();
    await render(withSafeArea(<UndoBar undoLabel="Deshacer" />));

    await act(async () => useUndo.getState().show('Se copió el almuerzo.', jest.fn()));
    await act(async () => jest.advanceTimersByTime(6000));

    expect(screen.queryByText('Se copió el almuerzo.')).not.toBeOnTheScreen();
    jest.useRealTimers();
  });
});
