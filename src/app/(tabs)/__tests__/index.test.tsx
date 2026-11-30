import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import MapTab from '@/app/(tabs)/index';
import type { FocusRequest } from '@/modules/map/campus-map';

// The map itself is native (Mapbox); only the props the tab hands it matter.
type MapProps = {
  focusRequest?: FocusRequest | null;
  onNavigatingChange?: (navigating: boolean) => void;
  onArOpenChange?: (open: boolean) => void;
};
const mockCampusMap = jest.fn((_props: MapProps) => null);
jest.mock('@/modules/map/campus-map', () => ({
  __esModule: true,
  default: (props: MapProps) => mockCampusMap(props),
}));

// Only the filter button slot of the search bar is under test here.
jest.mock('@/modules/map/poi-search', () => ({
  POI_SEARCH_INPUT_HEIGHT: 44,
  PoiSearch: ({ filterSlot }: { filterSlot: ReactNode }) => filterSlot,
}));

jest.mock('@/modules/siggi/siggi-greeting', () => ({
  SiggiGreeting: () => null,
}));

let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: jest.fn() }),
}));

beforeEach(() => {
  mockParams = {};
  mockCampusMap.mockClear();
});

function lastFocusRequest(): FocusRequest | null | undefined {
  const calls = mockCampusMap.mock.calls;
  return calls[calls.length - 1]?.[0].focusRequest;
}

test('the map options offer no rallye-only filter', async () => {
  await render(<MapTab />);
  await fireEvent.press(screen.getByLabelText('Map filter and style options'));

  expect(screen.queryByRole('switch')).toBeNull();
});

test('the map style segments announce which one is selected', async () => {
  await render(<MapTab />);
  await fireEvent.press(screen.getByLabelText('Map filter and style options'));

  const satellite = screen.getByRole('button', { name: 'Satellite' });
  expect(satellite.props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
  await fireEvent.press(satellite);
  expect(
    screen.getByRole('button', { name: 'Satellite' }).props.accessibilityState
  ).toEqual(expect.objectContaining({ selected: true }));
});

test('a figure focus builds its place card from translations', async () => {
  mockParams = { focusFigureId: 'siggi-schlosshof' };
  await render(<MapTab />);

  const request = lastFocusRequest();
  expect(request?.poi.name).toBe('Schlosshof-Siggi');
  expect(request?.poi.description.en).toMatch(/Siggi is hiding/);
  expect(request?.poi.description.de).toMatch(/versteckt sich ein Siggi/);
});

test('shows the emergency button on the map, hidden while navigating or in AR', async () => {
  await render(<MapTab />);
  expect(screen.getByLabelText('Emergency call')).toBeOnTheScreen();

  const props = () => mockCampusMap.mock.calls[mockCampusMap.mock.calls.length - 1][0];
  await act(async () => props().onNavigatingChange?.(true));
  expect(screen.queryByLabelText('Emergency call')).toBeNull();

  await act(async () => props().onNavigatingChange?.(false));
  expect(screen.getByLabelText('Emergency call')).toBeOnTheScreen();

  await act(async () => props().onArOpenChange?.(true));
  expect(screen.queryByLabelText('Emergency call')).toBeNull();
});
