import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import type { SearchItem } from '@/features/diary/search';

import { FoodRow } from './food-row';

function catalogFood(overrides: Partial<SearchItem>): SearchItem {
  return {
    origin: 'catalog',
    foodKey: 'tpca:B1',
    brand: null,
    quality: 'table',
    name: 'Acelga, hojas de, sin tallo',
    groupCode: 'B',
    basis: '100g',
    energyKcal: 8,
    ...overrides,
  };
}

describe('FoodRow', () => {
  it('shows the food with its group and its kcal per 100 g', async () => {
    const onPress = jest.fn();
    await render(
      <FoodRow item={catalogFood({ name: 'Ají dulce', energyKcal: 17 })} onPress={onPress} />,
    );

    expect(
      screen.getByText('Verduras, hortalizas y derivados · 17 kcal por 100 g'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /Ají dulce/ }));
    expect(onPress).toHaveBeenCalled();
  });

  it('labels a group S menu dish as «Estimado de menú»', async () => {
    await render(
      <FoodRow
        item={catalogFood({
          foodKey: 'tpca:SS155',
          name: 'Lomo saltado con arroz',
          groupCode: 'SS',
          quality: 'menu_estimate',
          energyKcal: 161,
        })}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('Plato: segundo · 161 kcal por 100 g')).toBeOnTheScreen();
    expect(screen.getByText('Estimado de menú')).toBeOnTheScreen();
  });

  it('says "sin dato" when the source has no energy, never zero', async () => {
    await render(<FoodRow item={catalogFood({ energyKcal: null })} onPress={jest.fn()} />);

    expect(screen.getByText('Verduras, hortalizas y derivados · kcal: sin dato')).toBeOnTheScreen();
  });

  it('labels values per 100 ml and shows the brand of a product', async () => {
    await render(
      <FoodRow
        item={catalogFood({
          origin: 'off',
          foodKey: '7750182002363',
          name: 'Leche evaporada',
          brand: 'Gloria',
          groupCode: null,
          quality: 'label',
          basis: '100ml',
          energyKcal: 42.4,
        })}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('Gloria · 42 kcal por 100 ml')).toBeOnTheScreen();
    expect(screen.queryByText('Estimado de menú')).not.toBeOnTheScreen();
  });
});
