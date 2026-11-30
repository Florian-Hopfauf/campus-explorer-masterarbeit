import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler, Pressable, Text } from 'react-native';

import { GlobalLevelUpOverlay } from '@/components/game/level-up-overlay';
import { POINTS_BURST_DURATION_MS } from '@/components/game/points-burst';
import { ProfileProvider, useProfile } from '@/modules/profile/profile-store';

// The overlay waits for the PointsBurst before it appears.

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ push: mockPush }),
}));

let mockRallyes = { completedRallyes: [] as string[], acknowledgedRallyes: [] as string[] };
jest.mock('@/modules/rallyes/rallye-store', () => ({
  useRallyeStore: () => mockRallyes,
}));

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

function AddPointsButton({ amount }: { amount: number }) {
  const { addPoints } = useProfile();
  return (
    <Pressable onPress={() => addPoints(amount)}>
      <Text>{`add ${amount}`}</Text>
    </Pressable>
  );
}

const tree = (amount: number) => (
  <ProfileProvider>
    <AddPointsButton amount={amount} />
    <GlobalLevelUpOverlay />
  </ProfileProvider>
);

async function renderWithPoints(stored: number, amount: number) {
  await AsyncStorage.setItem('campus-explorer:profile:points', String(stored));
  await render(tree(amount));
  await fireEvent.press(screen.getByText(`add ${amount}`));
  await act(() => {
    jest.advanceTimersByTime(POINTS_BURST_DURATION_MS);
  });
}

beforeEach(() => {
  mockStorage.__resetStore();
  mockPush.mockClear();
  mockRallyes = { completedRallyes: [], acknowledgedRallyes: [] };
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test('shows the level-up overlay without an emergency button', async () => {
  await renderWithPoints(20, 15);

  expect(screen.getByText('Level Up!')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Emergency call')).toBeNull();
});

test('holds the level-up back while a completed rallye is unacknowledged, then shows it', async () => {
  mockRallyes = { completedRallyes: ['onboarding-tour'], acknowledgedRallyes: [] };
  await renderWithPoints(20, 15);

  expect(screen.queryByText('Level Up!')).toBeNull();

  mockRallyes = { completedRallyes: ['onboarding-tour'], acknowledgedRallyes: ['onboarding-tour'] };
  await screen.rerender(tree(15));
  await act(() => {
    jest.advanceTimersByTime(POINTS_BURST_DURATION_MS);
  });

  expect(screen.getByText('Level Up!')).toBeOnTheScreen();
});

test('a completed rallye id no longer in the data does not hold the level-up back', async () => {
  mockRallyes = { completedRallyes: ['removed-rallye'], acknowledgedRallyes: [] };
  await renderWithPoints(20, 15);

  expect(screen.getByText('Level Up!')).toBeOnTheScreen();
});

test('the hardware back button dismisses the level-up overlay', async () => {
  const addListener = jest.spyOn(BackHandler, 'addEventListener');
  await renderWithPoints(20, 15);

  const handler = addListener.mock.calls.at(-1)?.[1] as (() => boolean | null | undefined) | undefined;
  expect(handler).toBeDefined();
  let handled: boolean | null | undefined;
  await act(() => {
    handled = handler!();
  });

  expect(handled).toBe(true);
  expect(screen.queryByText('Level Up!')).toBeNull();
  addListener.mockRestore();
});

test('announces a points-based cosmetic unlock without a level change', async () => {
  await renderWithPoints(40, 15);

  expect(screen.queryByText('Level Up!')).toBeNull();
  expect(screen.getByText('New for your Siggi!')).toBeOnTheScreen();
  expect(screen.getByText('Unlocked: Scarf')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Close notification'));
  expect(screen.queryByText('New for your Siggi!')).toBeNull();
});

test('the cosmetic unlock notification links to the wardrobe', async () => {
  await renderWithPoints(40, 15);

  await fireEvent.press(screen.getByText('Try it on now'));

  expect(mockPush).toHaveBeenCalledWith('/wardrobe');
  expect(screen.queryByText('New for your Siggi!')).toBeNull();
});
