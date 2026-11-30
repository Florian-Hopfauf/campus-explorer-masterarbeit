import { fireEvent, render, screen } from '@testing-library/react-native';

import { GameButton } from '@/components/game/game-button';

test('GameButton fires onPress and exposes a button role', async () => {
  const onPress = jest.fn();
  await render(<GameButton label="Los!" onPress={onPress} />);
  fireEvent.press(screen.getByRole('button', { name: 'Los!' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('disabled GameButton does not fire', async () => {
  const onPress = jest.fn();
  await render(<GameButton label="Los!" onPress={onPress} disabled />);
  fireEvent.press(screen.getByText('Los!'));
  expect(onPress).not.toHaveBeenCalled();
});

// RNTL measures no layout: only checks that the prop renders.
test('renders a small variant without changing the label', async () => {
  await render(<GameButton label="Continue" size="sm" onPress={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Continue' })).toBeOnTheScreen();
});
