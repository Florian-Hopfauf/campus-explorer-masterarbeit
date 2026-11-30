import { fireEvent, render, screen } from '@testing-library/react-native';

import ToursScreen from '@/modules/rallyes/tours-screen';
import { FigureProvider } from '@/modules/siggi/figure-store';

let mockActiveRallyeId: string | null;
let mockParams: { rallyeId?: string; navTs?: string } = {};

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('../rallye-store', () => ({
  useRallyeStore: () => ({
    activeRallyeId: mockActiveRallyeId,
    completedRallyes: [],
    startRallye: jest.fn(),
    abandonRallye: jest.fn(),
    acknowledgeRallye: jest.fn(),
    acknowledgedRallyes: [],
    isGroupMode: false,
    groupMembers: [],
    currentMemberIndex: 0,
    isChallengeLocked: () => false,
  }),
}));

beforeEach(() => {
  mockActiveRallyeId = null;
  mockParams = {};
});

jest.mock('../../challenges/challenge-store', () => ({
  useChallengeStore: () => ({
    statusFor: jest.fn(() => 'available'),
    startedAtFor: jest.fn(() => undefined),
    accept: jest.fn(),
    acceptTimed: jest.fn(),
    decline: jest.fn(),
    complete: jest.fn(),
  }),
}));

jest.mock('../../profile/profile-store', () => ({
  useProfile: () => ({ addPoints: jest.fn() }),
}));

// ChallengeList reads useFigureStore, so wrap in FigureProvider.
function renderTours() {
  return render(
    <FigureProvider>
      <ToursScreen />
    </FigureProvider>
  );
}

test('shows the rallye path and the free challenges section', async () => {
  await renderTours();

  expect(screen.getByText('Rallyes')).toBeOnTheScreen();
  expect(screen.getByText('Free challenges')).toBeOnTheScreen();
  // The challenge list is embedded, not just linked to.
  expect(screen.getAllByText('Accept').length).toBeGreaterThan(0);
});

// The first render sees activeRallyeId === null (async hydration); seeding
// useState from it would strand the tab on the first rallye.
test('follows the active rallye once the store has hydrated', async () => {
  const view = await renderTours();
  // Before hydration the first rallye in the data file stands in.
  expect(screen.getByRole('button', { name: 'Unteres Schloss Campus', selected: true })).toBeOnTheScreen();

  mockActiveRallyeId = 'campus-tour';
  await view.rerender(
    <FigureProvider>
      <ToursScreen />
    </FigureProvider>
  );

  expect(screen.getByRole('button', { name: 'Campus Tour', selected: true })).toBeOnTheScreen();
});

test('a tapped chip wins over the active rallye', async () => {
  mockActiveRallyeId = 'onboarding-tour';
  await renderTours();

  await fireEvent.press(screen.getByRole('button', { name: 'Campus Tour' }));

  expect(screen.getByRole('button', { name: 'Campus Tour', selected: true })).toBeOnTheScreen();
});

test('re-selects the linked rallye on a repeated link with a new navTs', async () => {
  mockParams = { rallyeId: 'campus-tour', navTs: '1' };
  const view = await renderTours();
  expect(screen.getByRole('button', { name: 'Campus Tour', selected: true })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Onboarding Tour' }));
  expect(screen.getByRole('button', { name: 'Onboarding Tour', selected: true })).toBeOnTheScreen();

  mockParams = { rallyeId: 'campus-tour', navTs: '2' };
  await view.rerender(
    <FigureProvider>
      <ToursScreen />
    </FigureProvider>
  );

  expect(screen.getByRole('button', { name: 'Campus Tour', selected: true })).toBeOnTheScreen();
});
