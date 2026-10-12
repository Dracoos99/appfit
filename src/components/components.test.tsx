import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from './button';
import { Callout } from './callout';
import { ChoiceList } from './choice-list';
import { SegmentedControl } from './segmented-control';
import { TextField } from './text-field';

describe('Button', () => {
  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Guardar objetivo" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar objetivo' }));

    expect(onPress).toHaveBeenCalled();
  });

  it('a disabled button shows its reason and does not respond', async () => {
    const onPress = jest.fn();
    await render(
      <Button
        label="Guardar macros"
        onPress={onPress}
        disabled
        disabledReason="Los porcentajes deben sumar 100."
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar macros' }));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByText('Los porcentajes deben sumar 100.')).toBeOnTheScreen();
  });
});

describe('Button with context', () => {
  it('lets a screen reader hear which row a short button acts on', async () => {
    await render(
      <Button
        variant="ghost"
        label="Quitar"
        accessibilityLabel="Quitar el pesaje de 79.5 kg"
        onPress={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Quitar el pesaje de 79.5 kg' })).toBeOnTheScreen();
  });
});

describe('Button danger', () => {
  it('offers the destructive variants, outlined and filled', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <Button variant="danger" label="Restaurar respaldo" onPress={onPress} />
        <Button variant="dangerSolid" label="Reemplazar mis datos" onPress={onPress} />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Reemplazar mis datos' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Restaurar respaldo' })).toBeOnTheScreen();
  });
});

describe('TextField', () => {
  it('shows the error instead of the hint', async () => {
    await render(
      <TextField
        label="Peso"
        unit="kg"
        hint="Con coma o punto."
        error="Entre 30 y 300 kg."
        value=""
      />,
    );

    expect(screen.getByText('Entre 30 y 300 kg.')).toBeOnTheScreen();
    expect(screen.queryByText('Con coma o punto.')).not.toBeOnTheScreen();
    expect(screen.getByText('kg')).toBeOnTheScreen();
  });

  it('passes what is typed', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Peso" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Peso'), '62,5');

    expect(onChangeText).toHaveBeenCalledWith('62,5');
  });
});

describe('SegmentedControl', () => {
  it('marks the selected option and reports a new one', async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        accessibilityLabel="Apariencia"
        options={[
          { value: 'automatic', label: 'Automática' },
          { value: 'light', label: 'Clara' },
          { value: 'dark', label: 'Oscura' },
        ]}
        value="automatic"
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Automática' })).toBeSelected();
    await fireEvent.press(screen.getByRole('radio', { name: 'Oscura' }));
    expect(onChange).toHaveBeenCalledWith('dark');
  });
});

describe('ChoiceList', () => {
  it('shows each choice with its description', async () => {
    const onChange = jest.fn();
    await render(
      <ChoiceList
        accessibilityLabel="Nivel de actividad"
        choices={[
          { value: 'sedentary', title: 'Sedentario', description: 'Trabajo de escritorio' },
          { value: 'light', title: 'Ligero', description: 'Ejercicio suave 1 a 3 días' },
        ]}
        value="light"
        onChange={onChange}
      />,
    );

    expect(screen.getByText('Trabajo de escritorio')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /Ligero/ })).toBeSelected();
    await fireEvent.press(screen.getByText('Sedentario'));
    expect(onChange).toHaveBeenCalledWith('sedentary');
  });
});

describe('Callout', () => {
  it('shows the bold start and the message', async () => {
    await render(
      <Callout tone="warn" title="Objetivo ajustado:">
        El déficit pedido supera el 25 % de tu gasto.
      </Callout>,
    );

    expect(screen.getByText(/El déficit pedido supera/)).toBeOnTheScreen();
    expect(screen.getByText(/Objetivo ajustado:/)).toBeOnTheScreen();
  });
});
