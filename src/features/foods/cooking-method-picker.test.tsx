import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { CookingMethodPicker, methodsFitSegments } from './cooking-method-picker';

describe('methodsFitSegments', () => {
  it('fits up to three short methods in a segmented control', () => {
    expect(methodsFitSegments(['Sancochado', 'Frito'])).toBe(true);
    expect(methodsFitSegments(['Sancochado', 'Graneado', 'Tostado'])).toBe(true);
  });

  it('needs a list with more methods or a long one (the guide allows five short options)', () => {
    expect(methodsFitSegments(['Sancochado', 'Graneado', 'Panetela', 'Tostado'])).toBe(false);
    expect(methodsFitSegments(['Sin factor', 'Sancochado (cabello de ángel)'])).toBe(false);
  });
});

describe('CookingMethodPicker', () => {
  it('chooses a method from a list when they do not fit', async () => {
    const onChange = jest.fn();
    await render(
      <CookingMethodPicker
        accessibilityLabel="Forma de cocción"
        options={[
          { value: 'a', label: 'Sancochado (cabello de ángel)' },
          { value: 'b', label: 'Tostado (entrefino)' },
        ]}
        value="a"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Sancochado (cabello de ángel)' })).toBeSelected();
    await fireEvent.press(screen.getByRole('radio', { name: 'Tostado (entrefino)' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});
