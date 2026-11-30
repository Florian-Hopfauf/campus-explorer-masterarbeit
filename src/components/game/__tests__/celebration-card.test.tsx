import { fireEvent, render, screen } from '@testing-library/react-native';

import { CelebrationCard } from '@/components/game/celebration-card';

test('CelebrationCard shows title, points and fires the primary action', async () => {
  const onPress = jest.fn();
  await render(
    <CelebrationCard
      title="Geschafft!"
      body="Rallye abgeschlossen."
      points={100}
      primaryAction={{ label: 'Weiter', onPress }}
    />
  );
  expect(screen.getByText('Geschafft!')).toBeOnTheScreen();
  expect(screen.getByText('+100 ⭐')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Weiter' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});
