import { render, screen } from '@testing-library/react-native';

import { EmergencyButton } from '@/modules/emergency/emergency-button';

test('renders an accessible emergency call button', async () => {
  await render(<EmergencyButton />);
  // The Link wrapper reports role="link", so query by label.
  expect(screen.getByLabelText('Emergency call')).toBeOnTheScreen();
});
