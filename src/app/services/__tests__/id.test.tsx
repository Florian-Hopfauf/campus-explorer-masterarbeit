import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import ServiceDetailScreen from '@/app/services/[id]';

let mockParams: { id: string } = { id: 'with-contact' };
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: mockPush }),
  Stack: { Screen: () => null },
}));

// Fixture, so assertions don't depend on the real directory content.
jest.mock('@/data/services', () => ({
  services: [
    {
      id: 'with-contact',
      name: 'Fixture Office (contact)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
      phone: '02717401234',
      email: 'fixture@uni-siegen.de',
    },
    {
      id: 'with-website',
      name: 'Fixture Office (web)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
      website: 'https://example.org',
    },
    {
      id: 'pending',
      name: 'Fixture Office (pending)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
    },
    {
      id: 'with-info',
      name: 'Fixture Office (info)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
      poiId: 'us-service',
      address: 'Fixture Street 1',
      hours: { de: 'Mo–Fr 10:00–12:00', en: 'Mon–Fri 10:00–12:00' },
      details: { de: 'Testdetails', en: 'Test details' },
    },
  ],
  resolveServiceHours: jest.requireActual('@/data/services').resolveServiceHours,
}));

const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);

afterEach(() => {
  mockParams = { id: 'with-contact' };
  openURL.mockClear();
  openURL.mockResolvedValue(undefined as never);
});

test('shows contact-pending when there is no phone or email', async () => {
  mockParams = { id: 'pending' };
  await render(<ServiceDetailScreen />);
  expect(screen.getByText('Contact details pending verification.')).toBeOnTheScreen();
});

test('dials the service phone number', async () => {
  await render(<ServiceDetailScreen />);
  await fireEvent.press(screen.getByText('Call 02717401234'));
  expect(Linking.openURL).toHaveBeenCalledWith('tel:02717401234');
});

test('falls back to an alert when dialing is unavailable', async () => {
  openURL.mockRejectedValueOnce(new Error('no activity handles tel:'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<ServiceDetailScreen />);
  await fireEvent.press(screen.getByText('Call 02717401234'));
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith(
      'Calling is not available on this device. Please dial 02717401234 manually.'
    )
  );
});

test('opens the mail client for the service email', async () => {
  await render(<ServiceDetailScreen />);
  await fireEvent.press(screen.getByText('Send email'));
  expect(Linking.openURL).toHaveBeenCalledWith('mailto:fixture@uni-siegen.de');
});

test('shows a translated not-found message for an unknown id', async () => {
  mockParams = { id: 'does-not-exist' };
  await render(<ServiceDetailScreen />);
  expect(screen.getByText('Service not found.')).toBeOnTheScreen();
});

test('labels address, hours and details via i18n', async () => {
  mockParams = { id: 'with-info' };
  await render(<ServiceDetailScreen />);
  expect(screen.getByText('Address')).toBeOnTheScreen();
  expect(screen.getByText('Opening hours')).toBeOnTheScreen();
  expect(screen.getByText('Details')).toBeOnTheScreen();
  // One hours source only: the service's own hours win over the POI's.
  expect(screen.getByText('Mon–Fri 10:00–12:00')).toBeOnTheScreen();
  expect(screen.getByText('Show on map')).toBeOnTheScreen();
});

test('opens the service website in the browser', async () => {
  mockParams = { id: 'with-website' };
  await render(<ServiceDetailScreen />);
  expect(screen.queryByText('Contact details pending verification.')).toBeNull();
  await fireEvent.press(screen.getByText('Open website'));
  expect(Linking.openURL).toHaveBeenCalledWith('https://example.org');
});

test('falls back to an alert when no browser is available', async () => {
  mockParams = { id: 'with-website' };
  openURL.mockRejectedValueOnce(new Error('no browser'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<ServiceDetailScreen />);
  await fireEvent.press(screen.getByText('Open website'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringContaining('https://example.org')));
});
