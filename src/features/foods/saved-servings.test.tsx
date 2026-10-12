import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { SavedServings } from './saved-servings';

describe('SavedServings', () => {
  it('saves the current amount with a name', async () => {
    const onSave = jest.fn();
    await render(
      <SavedServings servings={[]} amount={380} unit="g" onSave={onSave} onRemove={() => {}} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar 380 g como porción' }));
    await fireEvent.changeText(screen.getByLabelText('Nombre de la porción'), ' Mi plato ');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar porción' }));
    expect(onSave).toHaveBeenCalledWith('Mi plato');
  });

  it('needs a name, and an amount to save', async () => {
    const onSave = jest.fn();
    await render(
      <SavedServings servings={[]} amount={380} unit="g" onSave={onSave} onRemove={() => {}} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar 380 g como porción' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar porción' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(
      screen.getByText('Ponle un nombre, por ejemplo «Mi plato de almuerzo».'),
    ).toBeOnTheScreen();

    await render(
      <SavedServings servings={[]} amount={null} unit="g" onSave={onSave} onRemove={() => {}} />,
    );
    expect(screen.queryByRole('button', { name: /como porción/ })).not.toBeOnTheScreen();
  });

  it('lists the saved servings with a way to remove each', async () => {
    const onRemove = jest.fn();
    await render(
      <SavedServings
        servings={[{ id: 's1', label: 'Mi plato', amount: 380 }]}
        amount={100}
        unit="ml"
        onSave={() => {}}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText('Mi plato · 380 ml')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar la porción Mi plato' }));
    expect(onRemove).toHaveBeenCalledWith('s1');
  });
});
