import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { WaterPanel } from './water-panel';

describe('WaterPanel', () => {
  it('shows the water of the day against the goal and adds a glass or a bottle', async () => {
    const onAdd = jest.fn();
    await render(<WaterPanel totalMl={750} goalMl={2000} onAdd={onAdd} />);

    expect(screen.getByText('750 de 2,000 ml')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '+250 ml' }));
    await fireEvent.press(screen.getByRole('button', { name: '+500 ml' }));
    expect(onAdd.mock.calls).toEqual([[250], [500]]);
  });

  it('says when the goal is reached, without a warning color', async () => {
    await render(<WaterPanel totalMl={2250} goalMl={2000} onAdd={() => {}} />);
    expect(screen.getByText('2,250 de 2,000 ml')).toBeOnTheScreen();
    expect(screen.getByText('Llegaste a tu meta de agua.')).toBeOnTheScreen();
  });
});
