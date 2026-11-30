import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import EmergencyScreen from '@/modules/emergency/emergency-screen';

const openURL = jest
  .spyOn(Linking, 'openURL')
  .mockResolvedValue(undefined as never);

test('lists national emergency numbers and dials on press', async () => {
  await render(<EmergencyScreen />);
  await fireEvent.press(screen.getByText('Call 112'));
  expect(Linking.openURL).toHaveBeenCalledWith('tel:112');
  expect(screen.getByText('Call 110')).toBeOnTheScreen();
});

test('falls back to an alert when dialing is unavailable', async () => {
  openURL.mockRejectedValueOnce(new Error('no activity handles tel:'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<EmergencyScreen />);
  await fireEvent.press(screen.getByText('Call 112'));
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith(
      'Calling is not available on this device. Please dial 112 manually.'
    )
  );
});

test('campus entry comes first and is flagged as a placeholder', async () => {
  await render(<EmergencyScreen />);
  const calls = screen.getAllByText(/^Call /).map((node) => node.props.children);
  expect(calls).toEqual(['Call 0000 000-0000', 'Call 112', 'Call 110']);
  expect(
    screen.getByText('Placeholder number: the real number will be added once verified.')
  ).toBeOnTheScreen();
});
