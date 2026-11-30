import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

// If this fails, component test failures elsewhere are infrastructure, not code.
test('react-native-testing-library renders a plain component', async () => {
  await render(<Text>smoke</Text>);
  expect(screen.getByText('smoke')).toBeOnTheScreen();
});
