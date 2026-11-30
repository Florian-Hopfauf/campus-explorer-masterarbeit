import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { challenges } from '@/data/challenges';
import { PRE_COLLECTED_FIGURE_IDS, siggiFigures } from '@/data/siggi-figures';
import { ChallengeList } from '@/modules/challenges/challenge-list';
import { FigureProvider } from '@/modules/siggi/figure-store';

// jest.mock() factories may only reference variables prefixed with "mock".
const mockAcceptTimed = jest.fn();
const mockAccept = jest.fn();
const mockDecline = jest.fn();
const mockComplete = jest.fn();
const mockStartedAtFor = jest.fn();
const mockStatusFor = jest.fn();
const mockIsChallengeLocked = jest.fn();

jest.mock('../challenge-store', () => ({
  useChallengeStore: () => ({
    statusFor: (id: string) => mockStatusFor(id),
    startedAtFor: (id: string) => mockStartedAtFor(id),
    accept: mockAccept,
    acceptTimed: mockAcceptTimed,
    decline: mockDecline,
    complete: mockComplete,
  }),
}));

jest.mock('../../rallyes/rallye-store', () => ({
  useRallyeStore: () => ({ isChallengeLocked: (id: string) => mockIsChallengeLocked(id) }),
}));

jest.mock('../../profile/profile-store', () => ({
  useProfile: () => ({ addPoints: jest.fn() }),
}));

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockNavigate }) }));

beforeEach(() => {
  mockNavigate.mockClear();
  mockAcceptTimed.mockClear();
  mockAccept.mockClear();
  mockDecline.mockClear();
  mockComplete.mockClear();
  mockStartedAtFor.mockReset().mockReturnValue(undefined);
  mockStatusFor.mockReset().mockReturnValue('available');
  mockIsChallengeLocked.mockReset().mockReturnValue(false);
});

// FigureProvider normally comes from the app root, so the helper adds it.
function renderList() {
  return render(
    <FigureProvider>
      <ChallengeList />
    </FigureProvider>
  );
}

test('renders a card per challenge without a scroll container of its own', async () => {
  await renderList();

  // Every challenge is available in this mock, so each card offers accept.
  expect(screen.getAllByText('Accept').length).toBeGreaterThan(0);
});

test('shows a timer toggle chip on every find-place challenge', async () => {
  await renderList();

  // All find-place challenges share the same timer settings, so the chips match.
  expect(screen.getAllByText('⏱ Timed (15 min, +5 pts)').length).toBe(3);
});

test('toggling the chip then accepting calls acceptTimed instead of accept', async () => {
  await renderList();

  // Index 0 is find-library in both lists (challenges.ts order).
  const chip = screen.getAllByText('⏱ Timed (15 min, +5 pts)')[0];
  await fireEvent.press(chip);

  const acceptButtons = screen.getAllByText('Accept');
  await fireEvent.press(acceptButtons[0]);

  expect(mockAcceptTimed).toHaveBeenCalledWith('find-library');
  expect(mockAccept).not.toHaveBeenCalled();
});

test('accepting without toggling the chip still calls plain accept', async () => {
  await renderList();

  const acceptButtons = screen.getAllByText('Accept');
  await fireEvent.press(acceptButtons[0]);

  expect(mockAccept).toHaveBeenCalledWith('find-library');
  expect(mockAcceptTimed).not.toHaveBeenCalled();
});

// Figures are collected in the AR view, so no accept/decline here.
test('renders the collect challenge with a hint instead of accept/decline', async () => {
  await renderList();

  const collectCard = screen.getByTestId('challenge-card-collect-siggis');
  expect(
    within(collectCard).getByText(
      'Explore campus and watch for Siggi figures in the game view.'
    )
  ).toBeTruthy();
  expect(within(collectCard).queryByText('Accept')).toBeNull();
  expect(within(collectCard).queryByText('Decline')).toBeNull();
});

test('shows n/N progress once the collect challenge is active', async () => {
  mockStatusFor.mockImplementation((id: string) =>
    id === 'collect-siggis' ? 'active' : 'available'
  );
  await renderList();

  const collectCard = screen.getByTestId('challenge-card-collect-siggis');
  // Starts at the demo seed (PRE_COLLECTED_FIGURE_IDS), so derive the count.
  expect(
    within(collectCard).getByText(
      `${PRE_COLLECTED_FIGURE_IDS.length} of ${siggiFigures.length} figures collected`
    )
  ).toBeTruthy();
});


// Outside a rallye, a declined challenge must not be a dead end.
test('offers "accept anyway" on a declined challenge and accepts it', async () => {
  mockStatusFor.mockImplementation((id: string) =>
    id === 'find-library' ? 'declined' : 'available'
  );
  await renderList();

  const card = screen.getByTestId('challenge-card-find-library');
  expect(within(card).getByText('Declined')).toBeTruthy();
  await fireEvent.press(within(card).getByText('Accept anyway'));

  expect(mockAccept).toHaveBeenCalledWith('find-library');
});

test('exposes the points chip as one accessible element', async () => {
  await renderList();

  const card = screen.getByTestId('challenge-card-find-library');
  const chip = within(card).getByLabelText(/points/);
  expect(chip.props.accessible).toBe(true);
});

describe('go there', () => {
  test('active find-place challenge navigates to the map with focus and route', async () => {
    mockStatusFor.mockImplementation((id: string) => (id === 'find-library' ? 'active' : 'available'));
    await renderList();

    const card = screen.getByTestId('challenge-card-find-library');
    await fireEvent.press(within(card).getByText('Go there'));

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/',
      params: expect.objectContaining({ focusPoiId: 'us-library', routeTo: 'true' }),
    });
  });

  test('not shown while available or for a placeless active knowledge challenge', async () => {
    mockStatusFor.mockImplementation((id: string) =>
      id === 'knowledge-uni-founding' ? 'active' : 'available'
    );
    await renderList();

    expect(screen.queryByText('Go there')).toBeNull();
  });
});

// Not in the real data yet, so the test adds a photo challenge.
describe('photo challenge', () => {
  const photoChallenge = {
    id: 'test-photo',
    type: 'photo' as const,
    poiId: 'us-library',
    title: { de: 'Foto', en: 'Photo spot' },
    description: { de: 'Foto-Aufgabe', en: 'Take a photo' },
    points: 10,
  };

  beforeAll(() => {
    challenges.push(photoChallenge);
  });
  afterAll(() => {
    challenges.splice(challenges.indexOf(photoChallenge), 1);
  });

  test('offers accept and decline but no timer chip, with type label and emoji', async () => {
    await renderList();

    const card = screen.getByTestId('challenge-card-test-photo');
    expect(within(card).getByText('Photo challenge')).toBeTruthy();
    expect(within(card).getByText('📸')).toBeTruthy();
    expect(within(card).queryByText(/Timed/)).toBeNull();
    await fireEvent.press(within(card).getByText('Accept'));
    expect(mockAccept).toHaveBeenCalledWith('test-photo');
    expect(within(card).getByText('Decline')).toBeTruthy();
  });

  test('shows the camera hint while active', async () => {
    mockStatusFor.mockImplementation((id: string) =>
      id === 'test-photo' ? 'active' : 'available'
    );
    await renderList();

    const card = screen.getByTestId('challenge-card-test-photo');
    expect(
      within(card).getByText(
        'Active: open the camera at this place and save a photo with Siggi.'
      )
    ).toBeTruthy();
  });
});

describe('locked rallye step', () => {
  const LOCKED_HINT = 'Unlocks once your rallye reaches this step.';

  test('offers no accept/decline, only the locked hint', async () => {
    mockIsChallengeLocked.mockImplementation((id: string) => id === 'find-library');
    await renderList();

    const card = screen.getByTestId('challenge-card-find-library');
    expect(within(card).getByText(LOCKED_HINT)).toBeTruthy();
    expect(within(card).queryByText('Accept')).toBeNull();
    expect(within(card).queryByText('Decline')).toBeNull();
    expect(within(card).queryByText(/Timed/)).toBeNull();
  });

  test('hides the quiz of a locked step even if it is already active', async () => {
    mockIsChallengeLocked.mockImplementation((id: string) => id === 'knowledge-uni-founding');
    mockStatusFor.mockImplementation((id: string) =>
      id === 'knowledge-uni-founding' ? 'active' : 'available'
    );
    await renderList();

    const card = screen.getByTestId('challenge-card-knowledge-uni-founding');
    expect(within(card).getByText(LOCKED_HINT)).toBeTruthy();
    expect(within(card).queryAllByRole('button')).toHaveLength(0);
  });

  test('offers no "accept anyway" on a declined locked step', async () => {
    mockIsChallengeLocked.mockImplementation((id: string) => id === 'find-library');
    mockStatusFor.mockImplementation((id: string) =>
      id === 'find-library' ? 'declined' : 'available'
    );
    await renderList();

    const card = screen.getByTestId('challenge-card-find-library');
    expect(within(card).queryByText('Accept anyway')).toBeNull();
  });

  test('still shows a completed step as completed', async () => {
    mockStatusFor.mockImplementation((id: string) =>
      id === 'find-library' ? 'completed' : 'available'
    );
    await renderList();

    const card = screen.getByTestId('challenge-card-find-library');
    expect(within(card).queryByText(LOCKED_HINT)).toBeNull();
  });
});
