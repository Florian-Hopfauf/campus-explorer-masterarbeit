import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { RallyePath } from '../rallye-path';
import type { Rallye } from '@/data/rallyes';

let mockRallyeState: {
  activeRallyeId: string | null;
  isGroupMode: boolean;
  groupMembers: string[];
  currentMemberIndex: number;
};

const mockStartRallye = jest.fn();
const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: (...args: unknown[]) => mockNavigate(...args) }),
  // The group setup modal renders the emergency button, a Link.
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('../rallye-store', () => ({
  useRallyeStore: () => ({
    completedRallyes: [],
    activeRallyeId: mockRallyeState.activeRallyeId,
    startRallye: mockStartRallye,
    abandonRallye: jest.fn(),
    acknowledgeRallye: jest.fn(),
    acknowledgedRallyes: [],
    isGroupMode: mockRallyeState.isGroupMode,
    groupMembers: mockRallyeState.groupMembers,
    currentMemberIndex: mockRallyeState.currentMemberIndex,
  }),
}));

let mockStatuses: Record<string, string> = {};

jest.mock('@/modules/challenges/challenge-store', () => ({
  useChallengeStore: () => ({
    statusFor: (id: string) => mockStatuses[id] ?? 'available',
  }),
}));

jest.mock('@/modules/siggi/figure-store', () => ({
  useFigureStore: () => ({
    collectedFigureIds: [],
  }),
}));

jest.mock('@/data/challenges', () => ({
  challenges: [
    {
      id: 'find-campus-ar',
      type: 'find-place',
      poiId: 'poi-1',
      title: { de: 'Finde den Campus', en: 'Find the campus' },
    },
    {
      id: 'find-mensa',
      type: 'find-place',
      poiId: 'poi-2',
      title: { de: 'Finde die Mensa', en: 'Find the mensa' },
    },
  ],
}));

const mockRallye: Rallye = {
  id: 'campus-tour',
  title: { de: 'Campus-Tour', en: 'Campus Tour' },
  description: { de: '...', en: '...' },
  challengeIds: ['find-campus-ar', 'find-mensa'],
  rewardPoints: 100,
  isGroupAllowed: true,
};

const mockSoloRallye: Rallye = {
  id: 'library-explorer',
  title: { de: 'Bibliotheks-Tour', en: 'Library Explorer' },
  description: { de: '...', en: '...' },
  challengeIds: ['find-campus-ar', 'find-mensa'],
  rewardPoints: 50,
};

const noop = (key: string, options?: Record<string, unknown>) => {
  if (key === 'profile.rallyeProgress') return `Station ${options?.current}/${options?.total}`;
  if (key === 'profile.rallyeStart') return 'Start rallye';
  if (key === 'profile.rallyeContinue') return 'Continue';
  if (key === 'map.rallye.abort') return 'Abort rallye';
  if (key === 'profile.rallyeGroup.turnLabel') return 'Turn';
  if (key === 'profile.rallyeGroup.possibleChip') return 'Group option';
  if (key === 'profile.switchRallye.title') return 'Switch rallye?';
  if (key === 'profile.switchRallye.body') return 'Starting this rallye will abandon your current one. Continue?';
  if (key === 'profile.switchRallye.cancel') return 'Cancel';
  if (key === 'profile.switchRallye.confirm') return 'Switch';
  if (key === 'profile.rallyeDescriptionExpand') return 'Show full description';
  if (key === 'profile.rallyeDescriptionCollapse') return 'Shorten description';
  if (key === 'rallyes.path.nodeA11y') return `${options?.title}, ${options?.state}`;
  if (key === 'rallyes.path.stateDone') return 'done';
  if (key === 'rallyes.path.stateNext') return 'next station';
  if (key === 'rallyes.path.stateLocked') return 'locked';
  return key;
};

describe('RallyePath group roster', () => {
  it('shows no member chips for a solo active rallye', async () => {
    mockRallyeState = {
      activeRallyeId: 'campus-tour',
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);
    expect(screen.queryByText('Turn')).toBeNull();
  });

  it('shows member chips with the current turn for an active group rallye', async () => {
    mockRallyeState = {
      activeRallyeId: 'campus-tour',
      isGroupMode: true,
      groupMembers: ['Alice', 'Bob'],
      currentMemberIndex: 1,
    };
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);
    expect(screen.getByText('Turn')).toBeOnTheScreen();
    expect(screen.getByText('Alice')).toBeOnTheScreen();
    expect(screen.getByText('Bob')).toBeOnTheScreen();
  });
});

describe('RallyePath solo start switch confirmation', () => {
  beforeEach(() => {
    mockStartRallye.mockClear();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('starts immediately when no other rallye is active', async () => {
    mockRallyeState = {
      activeRallyeId: null,
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    fireEvent.press(screen.getByRole('button', { name: 'Start rallye' }));

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(mockStartRallye).toHaveBeenCalledWith('library-explorer');
  });

  it('shows a confirmation and does not start when a different rallye is active', async () => {
    mockRallyeState = {
      activeRallyeId: 'campus-tour',
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    fireEvent.press(screen.getByRole('button', { name: 'Start rallye' }));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Switch rallye?',
      'Starting this rallye will abandon your current one. Continue?',
      expect.any(Array)
    );
    expect(mockStartRallye).not.toHaveBeenCalled();
  });

  it('starts after confirming the switch', async () => {
    mockRallyeState = {
      activeRallyeId: 'campus-tour',
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
    (Alert.alert as jest.Mock).mockImplementationOnce((_title, _body, buttons) => {
      buttons?.find((b: any) => b.text === 'Switch')?.onPress?.();
    });
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    fireEvent.press(screen.getByRole('button', { name: 'Start rallye' }));

    expect(mockStartRallye).toHaveBeenCalledWith('library-explorer');
  });
});

// The description is clamped to two lines; tapping it reveals the rest.
describe('RallyePath description', () => {
  beforeEach(() => {
    mockRallyeState = {
      activeRallyeId: null,
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
  });

  it('expands and collapses on tap', async () => {
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);

    expect(screen.getByTestId('rallye-description').props.numberOfLines).toBe(2);

    await fireEvent.press(screen.getByLabelText('Show full description'));

    expect(screen.getByTestId('rallye-description').props.numberOfLines).toBeUndefined();

    await fireEvent.press(screen.getByLabelText('Shorten description'));

    expect(screen.getByTestId('rallye-description').props.numberOfLines).toBe(2);
  });
});

describe('RallyePath group-possible chip', () => {
  it('marks a rallye that can be played as a group', async () => {
    mockRallyeState = {
      activeRallyeId: null,
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);

    expect(screen.getByText('Group option')).toBeOnTheScreen();
  });

  it('does not mark a solo-only rallye', async () => {
    mockRallyeState = {
      activeRallyeId: null,
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
    // mockSoloRallye has no isGroupAllowed flag.
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    expect(screen.queryByText('Group option')).toBeNull();
  });

  it('drops the chip once the rallye is running — the roster says it now', async () => {
    mockRallyeState = {
      activeRallyeId: 'campus-tour',
      isGroupMode: true,
      groupMembers: ['Alice', 'Bob'],
      currentMemberIndex: 0,
    };
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);

    expect(screen.queryByText('Group option')).toBeNull();
  });
});

describe('RallyePath accessibility', () => {
  beforeEach(() => {
    mockRallyeState = {
      activeRallyeId: null,
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
  });

  afterEach(() => {
    mockStatuses = {};
  });

  it('announces each station with its state', async () => {
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);

    expect(screen.getByRole('button', { name: 'Find the campus, next station' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Find the mensa, locked')).toBeOnTheScreen();
  });

  it('announces a finished station as done', async () => {
    mockStatuses = { 'find-campus-ar': 'completed' };
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);

    expect(screen.getByRole('button', { name: 'Find the campus, done' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Find the mensa, next station' })).toBeOnTheScreen();
    expect(screen.getByText('Station 1/2')).toBeOnTheScreen();
  });

  it('hides decorative emojis from screen readers', async () => {
    mockStatuses = { 'find-campus-ar': 'completed' };
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);

    for (const emoji of ['🗺️', '🤝', '🎁', '⭐', '🌳', '🍄']) {
      expect(screen.queryByText(emoji, { includeHiddenElements: false })).toBeNull();
      expect(screen.getByText(emoji, { includeHiddenElements: true })).toBeTruthy();
    }
  });
});

describe('RallyePath continue', () => {
  it('opens the map on the next open station with a route', async () => {
    mockNavigate.mockClear();
    mockRallyeState = {
      activeRallyeId: 'library-explorer',
      isGroupMode: false,
      groupMembers: [],
      currentMemberIndex: 0,
    };
    mockStatuses = { 'find-campus-ar': 'completed' };
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    await fireEvent.press(screen.getByText('Continue'));

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/',
      params: expect.objectContaining({ focusPoiId: 'poi-2', routeTo: 'true' }),
    });
  });
});

describe('RallyePath station tap before the rallye runs', () => {
  beforeEach(() => {
    mockStartRallye.mockClear();
    mockNavigate.mockClear();
    mockStatuses = {};
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  const tapFirstStation = () =>
    fireEvent.press(screen.getByRole('button', { name: 'Find the campus, next station' }));
  const routeToFirstStation = {
    pathname: '/',
    params: expect.objectContaining({ focusPoiId: 'poi-1', routeTo: 'true' }),
  };

  it('starts the rallye, then opens the station with a route', async () => {
    mockRallyeState = { activeRallyeId: null, isGroupMode: false, groupMembers: [], currentMemberIndex: 0 };
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    await tapFirstStation();

    expect(mockStartRallye).toHaveBeenCalledWith('library-explorer');
    expect(mockNavigate).toHaveBeenCalledWith(routeToFirstStation);
  });

  it('neither starts nor navigates when the switch is cancelled', async () => {
    mockRallyeState = { activeRallyeId: 'campus-tour', isGroupMode: false, groupMembers: [], currentMemberIndex: 0 };
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    await tapFirstStation();

    expect(Alert.alert).toHaveBeenCalled();
    expect(mockStartRallye).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('opens the group setup and navigates only once the rallye started', async () => {
    mockRallyeState = { activeRallyeId: null, isGroupMode: false, groupMembers: [], currentMemberIndex: 0 };
    await render(<RallyePath rallye={mockRallye} lang="en" t={noop} />);

    await tapFirstStation();
    expect(mockNavigate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Start solo' }));

    expect(mockStartRallye).toHaveBeenCalledWith('campus-tour');
    expect(mockNavigate).toHaveBeenCalledWith(routeToFirstStation);
  });

  it('opens the station right away when the rallye already runs', async () => {
    mockRallyeState = { activeRallyeId: 'library-explorer', isGroupMode: false, groupMembers: [], currentMemberIndex: 0 };
    await render(<RallyePath rallye={mockSoloRallye} lang="en" t={noop} />);

    await tapFirstStation();

    expect(mockStartRallye).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith(routeToFirstStation);
  });
});
