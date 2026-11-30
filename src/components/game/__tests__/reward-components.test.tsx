import { render, screen } from '@testing-library/react-native';

import { PointsBurst } from '@/components/game/points-burst';
import { ProgressBar } from '@/components/game/progress-bar';

test('ProgressBar exposes its value for accessibility', async () => {
  await render(<ProgressBar progress={0.5} accessibilityLabel="Level progress" />);
  const bar = screen.getByLabelText('Level progress');
  expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50 });
});

test('ProgressBar clamps out-of-range progress', async () => {
  await render(<ProgressBar progress={1.7} accessibilityLabel="clamped" />);
  expect(screen.getByLabelText('clamped').props.accessibilityValue.now).toBe(100);
});

test('PointsBurst renders the reward amount', async () => {
  await render(<PointsBurst points={10} />);
  expect(screen.getByText('+10 ⭐')).toBeOnTheScreen();
});
