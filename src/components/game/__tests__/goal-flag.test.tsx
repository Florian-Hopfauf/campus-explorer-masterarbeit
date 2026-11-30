import { render, screen } from '@testing-library/react-native';

import { GoalFlag } from '../goal-flag';

describe('GoalFlag', () => {
  it('renders', async () => {
    await render(<GoalFlag />);
    expect(screen.getByTestId('goal-flag')).toBeTruthy();
  });
});
