import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { RecipeVariantPicker } from './recipe-variant-picker';

const VARIANTS = [
  { source_id: 'dish-lomo-saltado', label: 'Taza de acero' },
  { source_id: 'dish-lomo-saltado-taza-de-loza', label: 'Taza de loza' },
];

describe('RecipeVariantPicker', () => {
  it('marks the variant on screen and offers the other one', async () => {
    const onChange = jest.fn();
    await render(
      <RecipeVariantPicker variants={VARIANTS} current="dish-lomo-saltado" onChange={onChange} />,
    );
    expect(screen.getByRole('radio', { name: 'Taza de acero' })).toBeSelected();
    await fireEvent.press(screen.getByRole('radio', { name: 'Taza de loza' }));
    expect(onChange).toHaveBeenCalledWith('dish-lomo-saltado-taza-de-loza');
  });

  it('says why the cup changes the dish', async () => {
    await render(
      <RecipeVariantPicker variants={VARIANTS} current="dish-lomo-saltado" onChange={() => {}} />,
    );
    expect(screen.getByText('Taza de la receta')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'El recetario no dice qué taza usa, y TAFERA les da distinto peso: cambia los gramos de arroz y quinua, y con ellos la porción.',
      ),
    ).toBeOnTheScreen();
  });

  it('shows nothing for a recipe without variants', async () => {
    await render(
      <RecipeVariantPicker
        variants={[VARIANTS[0]]}
        current="dish-lomo-saltado"
        onChange={() => {}}
      />,
    );
    expect(screen.queryByRole('radio')).toBeNull();
  });
});
