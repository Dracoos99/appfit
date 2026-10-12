import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { NUTRIENT_KEYS, type NutritionValues } from '@/features/diary/nutrition';

import { AmountField, FoodFacts, NutrientTable } from './food-parts';

const noValues = Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, null])) as NutritionValues;

// SS155 "Lomo saltado con arroz": a menu estimate across strata.
const menuDish = {
  source: 'tpca' as const,
  groupCode: 'SS',
  provenance: { strata: ['A', 'B', 'C'] },
  energyKcalMin: 147,
  energyKcalMax: 189,
};

describe('FoodFacts', () => {
  it('says where a standard recipe comes from and what USDA completed', async () => {
    const usda = { source: 'USDA FoodData Central, SR Legacy', fdc_id: 173944 };
    await render(
      <FoodFacts
        origin="catalog"
        quality="recipe"
        detail={{
          source: 'curated',
          groupCode: null,
          provenance: { recipe_source: 'CENAN, recetario, p. 30', completed: { fiber_g: usda } },
          energyKcalMin: null,
          energyKcalMax: null,
        }}
      />,
    );
    expect(screen.getByText('Receta estándar')).toBeOnTheScreen();
    expect(screen.getByText(/Receta tomada de: CENAN, recetario, p. 30/)).toBeOnTheScreen();
    expect(
      screen.getByText('Completado con USDA FoodData Central (SR Legacy, dominio público): fibra.'),
    ).toBeOnTheScreen();
  });

  it('says where a product without a label takes its values from', async () => {
    const product = {
      source: 'custom' as const,
      groupCode: null,
      provenance: null,
      energyKcalMin: null,
      energyKcalMax: null,
    };
    await render(
      <FoodFacts
        origin="custom"
        quality={null}
        detail={{ ...product, linked: { foodKey: 'tpca:A12', name: 'Pan', quality: 'table' } }}
      />,
    );
    expect(
      screen.getByText('Valores de «Pan» (Tabla del INS): el envase no trae tabla nutricional.'),
    ).toBeOnTheScreen();

    await render(
      <FoodFacts
        origin="custom"
        quality={null}
        detail={{ ...product, linked: { foodKey: 'tpca:X', name: null, quality: null } }}
      />,
    );
    expect(screen.getByText(/ya no está en el catálogo/)).toBeOnTheScreen();
  });

  it('labels a group S dish as a menu estimate with its energy range', async () => {
    await render(<FoodFacts origin="catalog" quality="menu_estimate" detail={menuDish} />);

    expect(screen.getByText('Estimado de menú')).toBeOnTheScreen();
    expect(
      screen.getByText('Entre 147 y 189 kcal por 100 g según el local donde se midió.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/Varía mucho entre locales/)).not.toBeOnTheScreen();
  });

  it('warns when the range is more than double (high variability)', async () => {
    await render(
      <FoodFacts
        origin="catalog"
        quality="menu_estimate"
        detail={{ ...menuDish, energyKcalMin: 39, energyKcalMax: 239 }}
      />,
    );

    expect(screen.getByText(/Varía mucho entre locales/)).toBeOnTheScreen();
  });

  it('tells where the INS imputed a food from', async () => {
    await render(
      <FoodFacts
        origin="catalog"
        quality="table"
        detail={{
          source: 'tpca',
          groupCode: 'A',
          provenance: { origin: 'Tabla INCAP 2012', tpca_note: '*' },
          energyKcalMin: null,
          energyKcalMax: null,
        }}
      />,
    );

    expect(screen.getByText('Tabla del INS')).toBeOnTheScreen();
    expect(screen.getByText('El INS tomó estos valores de: Tabla INCAP 2012.')).toBeOnTheScreen();
    expect(screen.queryByText(/Entre .* kcal/)).not.toBeOnTheScreen();
  });

  it('credits Open Food Facts under the ODbL for a product', async () => {
    await render(<FoodFacts origin="off" quality="label" />);

    expect(screen.getByText('Open Food Facts')).toBeOnTheScreen();
    expect(screen.getByText(/Open Database License/)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver la licencia' })).toBeOnTheScreen();
  });
});

describe('NutrientTable', () => {
  it('shows a missing nutrient as «Sin dato», never as 0', async () => {
    await render(
      <NutrientTable
        title="Para 200 g"
        values={{ ...noValues, energyKcal: 322, proteinG: 18.4, fatG: 0 }}
      />,
    );

    expect(screen.getByText('322 kcal')).toBeOnTheScreen();
    expect(screen.getByText('18.4 g')).toBeOnTheScreen();
    // A real zero stays a zero.
    expect(screen.getByText('0 g')).toBeOnTheScreen();
    // Carbs, fiber, sugars, saturated fat and sodium have no value.
    expect(screen.getAllByText('Sin dato')).toHaveLength(5);
  });
});

describe('AmountField', () => {
  it('fills the amount from a shortcut and flags an invalid one', async () => {
    const onChangeText = jest.fn();
    await render(
      <AmountField basis="100g" text="" onChangeText={onChangeText} amount={null} servings={[]} />,
    );

    expect(screen.getByText('Escribe una cantidad mayor que 0.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: '150 g' }));
    expect(onChangeText).toHaveBeenCalledWith('150');
  });
});
