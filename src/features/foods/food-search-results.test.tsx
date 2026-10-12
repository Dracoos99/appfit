import '@/i18n';

import { render, screen } from '@testing-library/react-native';
import { DefaultTheme, ThemeProvider } from 'expo-router';

import type { SearchItem } from '@/features/diary/search';

import { FoodSearchResults } from './food-search-results';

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

async function renderResults(foods: SearchItem[]) {
  await render(
    <ThemeProvider value={DefaultTheme}>
      <FoodSearchResults foods={foods} />
    </ThemeProvider>,
  );
}

describe('FoodSearchResults', () => {
  it('shows each food with its group, its kcal and the plural count', async () => {
    await renderResults([
      catalogFood({ foodKey: 'tpca:B11', name: 'Ají dulce', energyKcal: 17 }),
      catalogFood({
        foodKey: 'tpca:SS155',
        name: 'Lomo saltado con arroz',
        groupCode: 'SS',
        energyKcal: 161,
      }),
    ]);

    expect(screen.getByText('2 resultados')).toBeOnTheScreen();
    expect(screen.getByText('Ají dulce')).toBeOnTheScreen();
    expect(
      screen.getByText('Verduras, hortalizas y derivados · 17 kcal por 100 g'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Plato: segundo · 161 kcal por 100 g')).toBeOnTheScreen();
  });

  it('says "sin dato" when the source has no energy, never zero', async () => {
    await renderResults([catalogFood({ energyKcal: null })]);

    expect(screen.getByText('Verduras, hortalizas y derivados · kcal: sin dato')).toBeOnTheScreen();
  });

  it('labels values per 100 ml', async () => {
    await renderResults([catalogFood({ basis: '100ml', groupCode: 'H', energyKcal: 42.4 })]);

    expect(
      screen.getByText('Bebidas (alcohólicas y analcohólicas) · 42 kcal por 100 ml'),
    ).toBeOnTheScreen();
  });

  it('uses the singular count for one food', async () => {
    await renderResults([catalogFood({})]);

    expect(screen.getByText('1 resultado')).toBeOnTheScreen();
  });

  it('says there are no results for an empty list', async () => {
    await renderResults([]);

    expect(screen.getByText('Sin resultados')).toBeOnTheScreen();
    expect(screen.queryByText(/^\d+ resultado/)).not.toBeOnTheScreen();
  });
});
