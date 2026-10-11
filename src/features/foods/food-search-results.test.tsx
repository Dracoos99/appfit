import '@/i18n';

import { render, screen } from '@testing-library/react-native';
import { DefaultTheme, ThemeProvider } from 'expo-router';

import { FoodSearchResults } from './food-search-results';
import type { SearchDemoFood } from './search-demo-repository';

async function renderResults(foods: SearchDemoFood[]) {
  await render(
    <ThemeProvider value={DefaultTheme}>
      <FoodSearchResults foods={foods} />
    </ThemeProvider>,
  );
}

describe('FoodSearchResults', () => {
  it('lists each food with its group and the plural count', async () => {
    await renderResults([
      { id: 1, name: 'Ají amarillo', groupName: 'Verduras' },
      { id: 2, name: 'Ají panca', groupName: 'Verduras' },
    ]);

    expect(screen.getByText('2 resultados')).toBeOnTheScreen();
    expect(screen.getByText('Ají amarillo')).toBeOnTheScreen();
    expect(screen.getByText('Ají panca')).toBeOnTheScreen();
    expect(screen.getAllByText('Verduras')).toHaveLength(2);
  });

  it('uses the singular count for one food', async () => {
    await renderResults([{ id: 7, name: 'Piña', groupName: 'Frutas' }]);

    expect(screen.getByText('1 resultado')).toBeOnTheScreen();
  });

  it('says there are no results for an empty list', async () => {
    await renderResults([]);

    expect(screen.getByText('Sin resultados')).toBeOnTheScreen();
    expect(screen.queryByText(/^\d+ resultado/)).not.toBeOnTheScreen();
  });
});
