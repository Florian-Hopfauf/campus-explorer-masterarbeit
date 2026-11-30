import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { PRE_COLLECTED_FIGURE_IDS, siggiFigures } from '@/data/siggi-figures';
import ProfileScreen from '@/modules/profile/profile-screen';
import { ProfileProvider } from '@/modules/profile/profile-store';
import { ChallengeProvider } from '@/modules/challenges/challenge-store';
import { FigureProvider } from '@/modules/siggi/figure-store';
import { AppearanceProvider } from '@/modules/siggi/appearance/appearance-store';

let mockRallyeState: {
  activeRallyeId: string | null;
  completedRallyes: string[];
  completedGroupRallyes: string[];
};

jest.mock('../../challenges/challenge-store', () => ({
  useChallengeStore: () => ({
    statusFor: jest.fn(() => 'available'),
  }),
  ChallengeProvider: ({ children }: any) => children,
}));

jest.mock('../../rallyes/rallye-store', () => ({
  useRallyeStore: () => ({
    activeRallyeId: mockRallyeState.activeRallyeId,
    completedRallyes: mockRallyeState.completedRallyes,
    completedGroupRallyes: mockRallyeState.completedGroupRallyes,
    startRallye: jest.fn(),
  }),
  RallyeProvider: ({ children }: any) => children,
}));

jest.mock('../../ar/photo-store', () => ({
  usePhotoStore: () => ({ photos: [] }),
  PhotoProvider: ({ children }: any) => children,
}));

// jest-expo has no GL context.
jest.mock('../../siggi/collection/siggi-collection-canvas', () => ({
  SiggiCollectionCanvas: () => null,
}));
jest.mock('../../siggi/appearance/siggi-model', () => ({ SiggiModel: () => null }));

beforeEach(() => {
  (AsyncStorage as typeof AsyncStorage & { __resetStore: () => void }).__resetStore();
  mockRallyeState = {
    activeRallyeId: 'onboarding-tour',
    completedRallyes: [],
    completedGroupRallyes: [],
  };
});

function renderProfileScreen() {
  return render(
    <ChallengeProvider>
      <FigureProvider>
        <ProfileProvider>
          <AppearanceProvider>
            <ProfileScreen />
          </AppearanceProvider>
        </ProfileProvider>
      </FigureProvider>
    </ChallengeProvider>
  );
}

test('shows identity, progress, rallyes and a contacts row', async () => {
  await renderProfileScreen();
  expect(screen.getByText('Guest')).toBeOnTheScreen();
  expect(screen.getByText('Level 1')).toBeOnTheScreen(); // Progress is now beside the avatar
  expect(screen.getByText('Your rallyes')).toBeOnTheScreen();
  expect(screen.getByText('Contacts')).toBeOnTheScreen();
});

test('opens the settings modal from the settings row', async () => {
  await renderProfileScreen();

  await fireEvent.press(screen.getByText('Settings'));

  expect(screen.getByText('Language')).toBeOnTheScreen();
});

test('shows real points and level/badge info', async () => {
  await renderProfileScreen();
  expect(screen.getByText('0/30 points to next level')).toBeOnTheScreen();
  expect(screen.getByText('Level 1')).toBeOnTheScreen();
  expect(screen.getByText('Badges')).toBeOnTheScreen();
});

test('says max level is reached instead of a next-level goal at the top level', async () => {
  await AsyncStorage.setItem('campus-explorer:profile:points', '620');
  await renderProfileScreen();

  expect(screen.getByText('Max level reached (620 points)')).toBeOnTheScreen();
  expect(screen.queryByText(/points to next level/)).toBeNull();
});

test('shows rallye progress as an overview linking to the tours tab, not the path itself', async () => {
  await renderProfileScreen();

  expect(screen.getByText('Onboarding Tour')).toBeOnTheScreen();
  expect(screen.getByText('Open in Tours')).toBeOnTheScreen();
  expect(screen.queryByText('Start rallye')).toBeNull();
});

test('tracks only running or completed rallyes, and says so when there are none', async () => {
  mockRallyeState = { activeRallyeId: null, completedRallyes: [], completedGroupRallyes: [] };
  await renderProfileScreen();

  expect(screen.getByText('No tour started yet')).toBeOnTheScreen();
  expect(screen.queryByText('Open in Tours')).toBeNull();
});

test('opens the badge gallery from the badges section', async () => {
  await renderProfileScreen();

  // Both shelves read "View all"; the accessibility label tells them apart.
  await fireEvent.press(screen.getByLabelText('All badges'));

  expect(screen.getByText('All badges')).toBeOnTheScreen();
});

test('opens the Siggi collection from its own section', async () => {
  await renderProfileScreen();

  expect(screen.getByText('Siggi Collection')).toBeOnTheScreen();
  expect(screen.getByTestId(`siggi-collection-tile-${siggiFigures[0].id}`)).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Siggi Collection'));

  expect(screen.getByLabelText('Close Siggi collection')).toBeOnTheScreen();
});

test('tapping a caught figure in the row opens its detail view', async () => {
  await renderProfileScreen();

  await fireEvent.press(screen.getByTestId(`siggi-collection-tile-${PRE_COLLECTED_FIGURE_IDS[0]}`));

  expect(screen.getByTestId('siggi-collection-detail')).toBeOnTheScreen();
});

test('labels badge tiles with their status and rallye rows with title and progress', async () => {
  await renderProfileScreen();

  expect(screen.getAllByLabelText(/, Not yet earned$/).length).toBeGreaterThan(0);
  expect(
    screen.getByLabelText(/^Onboarding Tour, Station \d+\/\d+\. Open in Tours$/)
  ).toBeOnTheScreen();
});
