import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { GameCard } from '@/components/game/game-card';
import { IconCircle } from '@/components/game/icon-circle';
import { Palette } from '@/constants/theme';

test('GameCard renders its children on a surface', async () => {
  await render(
    <GameCard surface="cream" testID="card">
      <Text>content</Text>
    </GameCard>
  );
  expect(screen.getByText('content')).toBeOnTheScreen();
});

test('IconCircle renders an emoji fallback', async () => {
  await render(<IconCircle color={Palette.game} emoji="📍" />);
  expect(screen.getByText('📍')).toBeOnTheScreen();
});
