import { fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { rallyes } from '@/data/rallyes';
import { PRE_COLLECTED_FIGURE_IDS, siggiFigures } from '@/data/siggi-figures';
import { SiggiGreeting } from '@/modules/siggi/siggi-greeting';
import { FigureProvider } from '@/modules/siggi/figure-store';
import { ProfileProvider } from '@/modules/profile/profile-store';
import { AppearanceProvider } from '@/modules/siggi/appearance/appearance-store';

const STORAGE_KEY = 'campus-explorer:siggi:collectedFigures';

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

let mockRallyeState: {
  activeRallyeId: string | null;
  isGroupMode: boolean;
  groupMembers: string[];
  currentMemberIndex: number;
  completedRallyes: string[];
};

const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ navigate: (...args: unknown[]) => mockNavigate(...args) }),
}));

jest.mock('../../rallyes/rallye-store', () => ({
  useRallyeStore: () => mockRallyeState,
}));

jest.mock('../../challenges/challenge-store', () => ({
  useChallengeStore: () => ({
    statusFor: jest.fn(() => 'available'),
  }),
}));

// No GL context under jest.
jest.mock('@/modules/siggi/appearance/siggi-model', () => ({ SiggiModel: () => null }));

beforeEach(() => {
  mockRallyeState = {
    activeRallyeId: null,
    isGroupMode: false,
    groupMembers: [],
    currentMemberIndex: 0,
    completedRallyes: [],
  };
  mockStorage.__resetStore();
});

function renderGreeting() {
  return render(
    <ProfileProvider>
      <FigureProvider>
        <AppearanceProvider>
          <SiggiGreeting />
        </AppearanceProvider>
      </FigureProvider>
    </ProfileProvider>
  );
}

async function renderGreetingExpanded() {
  await renderGreeting();
  await fireEvent.press(screen.getByRole('button', { name: "Open Siggi's greeting" }));
  return screen;
}

test('Siggi starts collapsed to an avatar and opens the greeting on tap', async () => {
  await renderGreeting();

  expect(
    screen.queryByText("Hi, I'm Siggi! Ready to explore the campus?")
  ).not.toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button'));

  expect(
    screen.getByText("Hi, I'm Siggi! Ready to explore the campus?")
  ).toBeOnTheScreen();
});

test('does not show a turn indicator for a solo active rallye', async () => {
  mockRallyeState = {
    activeRallyeId: 'onboarding-tour',
    isGroupMode: false,
    groupMembers: [],
    currentMemberIndex: 0,
    completedRallyes: [],
  };
  await renderGreeting();

  expect(screen.queryByText(/'s turn/)).toBeNull();
});

test('shows the current member turn for a group active rallye', async () => {
  mockRallyeState = {
    activeRallyeId: 'onboarding-tour',
    isGroupMode: true,
    groupMembers: ['Alice', 'Bob'],
    currentMemberIndex: 1,
    completedRallyes: [],
  };
  await renderGreeting();

  expect(screen.getByText("Bob's turn")).toBeOnTheScreen();
});

test('shows an accessible "Ask Siggi" link to the chatbot once expanded', async () => {
  await renderGreeting();
  await fireEvent.press(screen.getByRole('button', { name: "Open Siggi's greeting" }));

  expect(screen.getByLabelText('Ask Siggi')).toBeOnTheScreen();
});

it('counts a freshly collected figure on top of the seeded ones', async () => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(['siggi-schlosshof']));

  const screen = await renderGreetingExpanded();

  const done = PRE_COLLECTED_FIGURE_IDS.length + 1;
  expect(await screen.findByText(new RegExp(`${done}.*${siggiFigures.length}`))).toBeTruthy();
});

it('reports the seeded figures on a fresh install', async () => {
  const screen = await renderGreetingExpanded();

  const done = PRE_COLLECTED_FIGURE_IDS.length;
  expect(
    await screen.findByText(new RegExp(`${done}.*${siggiFigures.length}`))
  ).toBeTruthy();
});

test('closes via an explicit close button, independent of the avatar toggle', async () => {
  const screen = await renderGreetingExpanded();

  expect(
    screen.getByText("Hi, I'm Siggi! Ready to explore the campus?")
  ).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText("Dismiss Siggi's message"));

  expect(
    screen.queryByText("Hi, I'm Siggi! Ready to explore the campus?")
  ).not.toBeOnTheScreen();
  // the avatar toggle is still there and still opens it again
  expect(screen.getByRole('button', { name: "Open Siggi's greeting" })).toBeOnTheScreen();
});

test('keeps the avatar toggle accessible while the bubble is open, side by side', async () => {
  const screen = await renderGreetingExpanded();

  expect(screen.getByRole('button', { name: "Close Siggi's greeting" })).toBeOnTheScreen();
  expect(
    screen.getByText("Hi, I'm Siggi! Ready to explore the campus?")
  ).toBeOnTheScreen();
});

test('re-expands when the same rallye is started again after ending', async () => {
  mockRallyeState = { ...mockRallyeState, activeRallyeId: 'onboarding-tour' };
  const tree = () => (
    <ProfileProvider>
      <FigureProvider>
        <AppearanceProvider>
          <SiggiGreeting />
        </AppearanceProvider>
      </FigureProvider>
    </ProfileProvider>
  );
  const { rerender } = await render(tree());
  // Auto-expanded on start; the player closes it.
  await fireEvent.press(screen.getByRole('button', { name: "Close Siggi's greeting" }));
  expect(screen.getByRole('button', { name: "Open Siggi's greeting" })).toBeOnTheScreen();

  mockRallyeState = { ...mockRallyeState, activeRallyeId: null };
  await rerender(tree());
  mockRallyeState = { ...mockRallyeState, activeRallyeId: 'onboarding-tour' };
  await rerender(tree());

  expect(screen.getByRole('button', { name: "Close Siggi's greeting" })).toBeOnTheScreen();
});

test('during a rallye Siggi only names the task, no rallye title or figure tally', async () => {
  mockRallyeState = {
    activeRallyeId: 'onboarding-tour',
    isGroupMode: false,
    groupMembers: [],
    currentMemberIndex: 0,
    completedRallyes: [],
  };
  await renderGreeting();

  expect(screen.getByText(/^Find: /)).toBeTruthy();
  expect(screen.queryByText(/Active Rallye/)).toBeNull();
  expect(screen.queryByText(/Next station/)).toBeNull();
  expect(screen.queryByText(/Siggi figures/)).toBeNull();
});

test('"Navigate" opens the route preview to the current station', async () => {
  mockNavigate.mockClear();
  mockRallyeState = {
    activeRallyeId: 'onboarding-tour',
    isGroupMode: false,
    groupMembers: [],
    currentMemberIndex: 0,
    completedRallyes: [],
  };
  await renderGreeting();

  // The way button takes the "Ask Siggi" slot during a rallye.
  expect(screen.queryByLabelText('Ask Siggi')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Navigate' }));

  expect(mockNavigate).toHaveBeenCalledWith({
    pathname: '/',
    params: expect.objectContaining({ routeTo: 'true' }),
  });
});

test('offers no way without a running rallye', async () => {
  await renderGreetingExpanded();
  expect(screen.queryByRole('button', { name: 'Navigate' })).toBeNull();
});

test('offers no way while the current station is a placeless question', async () => {
  // 'knowledge-uni-founding' has no poiId, it is answered in the tours tab.
  rallyes.push({
    id: 'placeless-test',
    title: { de: 'T', en: 'T' },
    description: { de: 'T', en: 'T' },
    challengeIds: ['knowledge-uni-founding'],
    rewardPoints: 0,
  });
  try {
    mockRallyeState = { ...mockRallyeState, activeRallyeId: 'placeless-test' };
    await renderGreeting();
    expect(screen.queryByRole('button', { name: 'Navigate' })).toBeNull();
    expect(screen.getByLabelText('Ask Siggi')).toBeOnTheScreen();
  } finally {
    rallyes.pop();
  }
});
