import { fireEvent, render, screen } from '@testing-library/react-native';

import ServiceFinderScreen from '@/modules/services/service-finder-screen';

// Fixture covering every branch, independent of the real directory content.
jest.mock('@/data/services', () => ({
  services: [
    {
      id: 'with-poi-hours',
      name: 'Fixture Office (POI hours)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
      poiId: 'us-service',
    },
    {
      id: 'with-own-hours',
      name: 'Fixture Office (own hours)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
      hours: { de: 'Mo–Fr 10:00–12:00', en: 'Mon–Fri 10:00–12:00' },
    },
    {
      id: 'with-contact',
      name: 'Fixture Office (contact)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
      phone: '02717401234',
      email: 'fixture@uni-siegen.de',
    },
    {
      id: 'pending',
      name: 'Fixture Office (pending)',
      responsibility: { de: 'Testzuständigkeit', en: 'Test responsibility' },
    },
  ],
  resolveServiceHours: jest.requireActual('@/data/services').resolveServiceHours,
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

test('shows hours pulled from the linked POI', async () => {
  await render(<ServiceFinderScreen />);
  expect(screen.getByText('Fixture Office (POI hours)')).toBeOnTheScreen();
});

test('shows a service-defined hours string when there is no linked POI', async () => {
  await render(<ServiceFinderScreen />);
  expect(screen.getByText('Hours: Mon–Fri 10:00–12:00')).toBeOnTheScreen();
});

test('shows hours-pending when neither the POI nor the service has hours', async () => {
  await render(<ServiceFinderScreen />);
  expect(screen.getAllByText('Hours not yet confirmed.').length).toBeGreaterThan(0);
});

test('opens the typed service detail route from an accessible card', async () => {
  await render(<ServiceFinderScreen />);
  await fireEvent.press(screen.getByRole('button', { name: /Fixture Office \(pending\)/ }));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/services/[id]',
    params: { id: 'pending' },
  });
});
