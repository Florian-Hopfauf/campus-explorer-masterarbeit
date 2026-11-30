import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { RallyeProvider, SELF_MEMBER, useRallyeStore } from '../rallye-store';

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

let mockStatusMap: Record<string, string> = {};
let mockChallengesHydrated = true;
const mockAccept = jest.fn();
const mockRelease = jest.fn();

jest.mock('../../challenges/challenge-store', () => ({
  useChallengeStore: () => ({
    statusFor: jest.fn((id: string) => mockStatusMap[id] || 'available'),
    accept: mockAccept,
    release: mockRelease,
    isHydrated: mockChallengesHydrated,
  }),
}));

jest.mock('../../profile/profile-store', () => ({
  useProfile: () => ({
    addPoints: jest.fn(),
  }),
}));

beforeEach(() => {
  mockStorage.__resetStore();
  mockStatusMap = {};
  mockAccept.mockClear();
  mockRelease.mockClear();
  mockChallengesHydrated = true;
});

describe('useRallyeStore', () => {
  it('locks no step until both stores have hydrated', async () => {
    mockChallengesHydrated = false;
    const { result, rerender } = await renderHook(() => useRallyeStore(), {
      wrapper: RallyeProvider,
    });
    await act(() => result.current.startRallye('campus-tour'));
    expect(result.current.isChallengeLocked('find-unteres-schloss')).toBe(false);

    mockChallengesHydrated = true;
    await rerender({});
    expect(result.current.isChallengeLocked('find-unteres-schloss')).toBe(true);
  });

  it('starts with null active rallye and empty completed array', async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    expect(result.current.activeRallyeId).toBeNull();
    expect(result.current.completedRallyes).toEqual([]);
    expect(result.current.isGroupMode).toBe(false);
    expect(result.current.groupMembers).toEqual([]);
    expect(result.current.currentMemberIndex).toBe(0);
  });

  it('can start a rallye', async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    await act(() => {
      result.current.startRallye('tour-1');
    });
    expect(result.current.activeRallyeId).toBe('tour-1');
    expect(result.current.isGroupMode).toBe(false);
  });

  it('auto re-accepts a declined challenge belonging to the newly active rallye', async () => {
    mockStatusMap['find-campus-ar'] = 'declined';
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    await act(() => result.current.startRallye('onboarding-tour'));

    expect(mockAccept).toHaveBeenCalledWith('find-campus-ar');
  });

  it('does not re-trigger accept once the target challenge is already active', async () => {
    mockStatusMap['find-campus-ar'] = 'active';
    const { result, rerender } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    await act(() => result.current.startRallye('onboarding-tour'));
    mockAccept.mockClear();

    await act(async () => {
      rerender({});
    });

    expect(mockAccept).not.toHaveBeenCalled();
  });

  it('can start a group rallye', async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    await act(() => {
      result.current.startGroupRallye('tour-1', ['Alice', 'Bob']);
    });
    expect(result.current.activeRallyeId).toBe('tour-1');
    expect(result.current.isGroupMode).toBe(true);
    expect(result.current.groupMembers).toEqual(['Alice', 'Bob']);
    expect(result.current.currentMemberIndex).toBe(0);
  });

  it('can abandon a rallye', async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    await act(() => result.current.startRallye('tour-1'));
    await act(() => result.current.abandonRallye());
    expect(result.current.activeRallyeId).toBeNull();
    expect(result.current.isGroupMode).toBe(false);
  });

  it('releases the active challenge when abandoning a rallye', async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    await act(() => result.current.startRallye('onboarding-tour'));

    // onboarding-tour's first challenge is auto-accepted by the store.
    mockStatusMap['find-campus-ar'] = 'active';

    await act(() => result.current.abandonRallye());

    expect(mockRelease).toHaveBeenCalledWith('find-campus-ar');
  });

  it('does not release anything when abandoning with no active challenge', async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    await act(() => result.current.startRallye('onboarding-tour'));
    // No challenge marked active in mockStatusMap.

    await act(() => result.current.abandonRallye());

    expect(mockRelease).not.toHaveBeenCalled();
  });

  it("releases the previous rallye's active challenge when switching to a different rallye", async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    await act(() => result.current.startRallye('onboarding-tour'));

    mockStatusMap['find-campus-ar'] = 'active';

    await act(() => result.current.startRallye('campus-tour'));

    expect(mockRelease).toHaveBeenCalledWith('find-campus-ar');
    expect(result.current.activeRallyeId).toBe('campus-tour');
  });

  it("releases the previous rallye's active challenge when switching into a group rallye", async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    await act(() => result.current.startRallye('onboarding-tour'));

    mockStatusMap['find-campus-ar'] = 'active';

    await act(() => result.current.startGroupRallye('campus-tour', ['Alice', 'Bob']));

    expect(mockRelease).toHaveBeenCalledWith('find-campus-ar');
  });

  it('hydrates from AsyncStorage', async () => {
    await AsyncStorage.setItem('campus-explorer:rallyes:state', JSON.stringify({
      activeRallyeId: 'campus-tour',
      completedRallyes: ['tour-1']
    }));
    
    mockStorage.__resetStore();
    await AsyncStorage.setItem('campus-explorer:rallyes:state', JSON.stringify({
      activeRallyeId: 'campus-tour',
      completedRallyes: ['tour-1']
    }));

    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    expect(result.current.activeRallyeId).toBe('campus-tour');
    expect(result.current.completedRallyes).toEqual(['tour-1']);
    expect(result.current.isGroupMode).toBe(false);
  });

  it('hydrates group mode fields from AsyncStorage', async () => {
    await AsyncStorage.setItem('campus-explorer:rallyes:state', JSON.stringify({
      activeRallyeId: 'onboarding-tour',
      completedRallyes: [],
      acknowledgedRallyes: [],
      isGroupMode: true,
      groupMembers: ['Alice', 'Bob', 'Charlie'],
      currentMemberIndex: 1,
    }));
    
    mockStorage.__resetStore();
    await AsyncStorage.setItem('campus-explorer:rallyes:state', JSON.stringify({
      activeRallyeId: 'onboarding-tour',
      completedRallyes: [],
      acknowledgedRallyes: [],
      isGroupMode: true,
      groupMembers: ['Alice', 'Bob', 'Charlie'],
      currentMemberIndex: 1,
    }));

    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    expect(result.current.activeRallyeId).toBe('onboarding-tour');
    expect(result.current.isGroupMode).toBe(true);
    expect(result.current.groupMembers).toEqual(['Alice', 'Bob', 'Charlie']);
    expect(result.current.currentMemberIndex).toBe(1);
  });

  it('increments currentMemberIndex modulo groupMembers length when a challenge is completed', async () => {
    const { result, rerender } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    
    await act(async () => {
      result.current.startGroupRallye('onboarding-tour', ['Alice', 'Bob']);
    });
    expect(result.current.currentMemberIndex).toBe(0);

    mockStatusMap['find-campus-ar'] = 'completed';
    
    await act(async () => {
      rerender({});
    });

    expect(result.current.currentMemberIndex).toBe(1);

    mockStatusMap['find-mensa'] = 'completed';
    
    await act(async () => {
      rerender({});
    });

    expect(result.current.currentMemberIndex).toBe(0); // modulo 2 wraps back to 0
  });

  it('does not increment currentMemberIndex if not hydrated', async () => {
    mockChallengesHydrated = false;
    const { result, rerender } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    
    await act(async () => {
      result.current.startGroupRallye('onboarding-tour', ['Alice', 'Bob']);
    });
    expect(result.current.currentMemberIndex).toBe(0);

    mockStatusMap['find-campus-ar'] = 'completed';
    
    await act(async () => {
      rerender({});
    });

    expect(result.current.currentMemberIndex).toBe(0); // remains 0 because not hydrated
  });

  it('does not advance currentMemberIndex on hydration when starting up with challenges already completed', async () => {
    await AsyncStorage.setItem('campus-explorer:rallyes:state', JSON.stringify({
      activeRallyeId: 'onboarding-tour',
      completedRallyes: [],
      acknowledgedRallyes: [],
      isGroupMode: true,
      groupMembers: ['Alice', 'Bob'],
      currentMemberIndex: 0,
    }));

    // Mock that a challenge in the active rally is already completed
    mockStatusMap['find-campus-ar'] = 'completed';

    // Start with challenges unhydrated
    mockChallengesHydrated = false;

    const { result, rerender } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Rally store is now hydrated, but challenges store is still unhydrated
    expect(result.current.isHydrated).toBe(true);
    expect(result.current.activeRallyeId).toBe('onboarding-tour');
    expect(result.current.currentMemberIndex).toBe(0);

    // Now challenges store hydrates
    mockChallengesHydrated = true;

    await act(async () => {
      rerender({});
    });

    expect(result.current.currentMemberIndex).toBe(0);
  });
});

// The teamplayer badge asks "did you finish a rallye as a group?". Group
// mode is cleared on completion, so the answer has to be recorded as it happens.
describe('completedGroupRallyes', () => {
  const onboardingChallengeIds = [
    'find-campus-ar',
    'find-mensa',
    'find-library',
    'find-service',
    'knowledge-library-floors',
    'knowledge-mensa-operator',
  ];

  const completeAll = () => {
    for (const id of onboardingChallengeIds) {
      mockStatusMap[id] = 'completed';
    }
  };

  it('starts empty and hydrates a payload written before the field existed', async () => {
    await AsyncStorage.setItem(
      'campus-explorer:rallyes:state',
      JSON.stringify({ activeRallyeId: null, completedRallyes: ['cafeteria-crawl'] })
    );

    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    expect(result.current.completedRallyes).toEqual(['cafeteria-crawl']);
    expect(result.current.completedGroupRallyes).toEqual([]);
  });

  it('records a rallye auto-completed in group mode', async () => {
    const { result, rerender } = await renderHook(() => useRallyeStore(), {
      wrapper: RallyeProvider,
    });

    await act(() => result.current.startGroupRallye('onboarding-tour', ['Alice', 'Bob']));
    completeAll();
    await act(async () => {
      rerender({});
    });

    expect(result.current.completedRallyes).toContain('onboarding-tour');
    expect(result.current.completedGroupRallyes).toContain('onboarding-tour');
  });

  it('does not record a rallye auto-completed solo', async () => {
    const { result, rerender } = await renderHook(() => useRallyeStore(), {
      wrapper: RallyeProvider,
    });

    await act(() => result.current.startRallye('onboarding-tour'));
    completeAll();
    await act(async () => {
      rerender({});
    });

    expect(result.current.completedRallyes).toContain('onboarding-tour');
    expect(result.current.completedGroupRallyes).toEqual([]);
  });
});

describe('reset', () => {
  it('restores the initial state after starting, completing and grouping a rallye', async () => {
    const { result, rerender } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    await act(() => result.current.startGroupRallye('library-explorer', ['Alice', 'Bob']));
    mockStatusMap['find-library'] = 'completed';
    mockStatusMap['knowledge-library-floors'] = 'completed';
    await act(async () => {
      rerender({});
    });
    await act(() => result.current.acknowledgeRallye('library-explorer'));
    expect(result.current.completedGroupRallyes).toContain('library-explorer');

    await act(() => result.current.reset());

    expect(result.current.activeRallyeId).toBeNull();
    expect(result.current.completedRallyes).toEqual([]);
    expect(result.current.completedGroupRallyes).toEqual([]);
    expect(result.current.acknowledgedRallyes).toEqual([]);
    expect(result.current.isGroupMode).toBe(false);
    expect(result.current.groupMembers).toEqual([]);
    expect(result.current.currentMemberIndex).toBe(0);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:rallyes:state',
      JSON.stringify({
        activeRallyeId: null,
        completedRallyes: [],
        completedGroupRallyes: [],
        acknowledgedRallyes: [],
        isGroupMode: false,
        groupMembers: [],
        currentMemberIndex: 0,
      })
    );
  });
});

const STORAGE_KEY = 'campus-explorer:rallyes:state';

const lastPersisted = () => {
  const calls = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(
    ([key]) => key === STORAGE_KEY
  );
  return calls[calls.length - 1][1] as string;
};

// A NaN member index would persist as null and fail hydration.
describe('group rallye completion survives a restart', () => {
  it('persists a valid member index and re-hydrates the completion', async () => {
    const { result, rerender, unmount } = await renderHook(() => useRallyeStore(), {
      wrapper: RallyeProvider,
    });
    await act(() => result.current.startGroupRallye('library-explorer', ['Alice', 'Bob']));
    mockStatusMap['find-library'] = 'completed';
    mockStatusMap['knowledge-library-floors'] = 'completed';
    await act(async () => {
      rerender({});
    });
    await act(() => result.current.acknowledgeRallye('library-explorer'));

    expect(result.current.currentMemberIndex).toBe(0);
    const persisted = lastPersisted();
    expect(JSON.parse(persisted).currentMemberIndex).toBe(0);
    await unmount();

    mockStorage.__resetStore();
    await AsyncStorage.setItem(STORAGE_KEY, persisted);
    const second = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });
    expect(second.result.current.completedRallyes).toContain('library-explorer');
    expect(second.result.current.completedGroupRallyes).toContain('library-explorer');
    expect(second.result.current.acknowledgedRallyes).toContain('library-explorer');
  });

  it('keeps valid fields when a single persisted field is corrupt', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeRallyeId: null,
        completedRallyes: ['cafeteria-crawl'],
        completedGroupRallyes: ['onboarding-tour'],
        acknowledgedRallyes: ['cafeteria-crawl'],
        isGroupMode: false,
        groupMembers: [],
        currentMemberIndex: null,
      })
    );

    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    expect(result.current.completedRallyes).toEqual(['cafeteria-crawl']);
    expect(result.current.completedGroupRallyes).toEqual(['onboarding-tour']);
    expect(result.current.acknowledgedRallyes).toEqual(['cafeteria-crawl']);
    expect(result.current.currentMemberIndex).toBe(0);
  });

  it('drops non-string entries instead of the whole list', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ activeRallyeId: 42, completedRallyes: ['cafeteria-crawl', 7] })
    );

    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    expect(result.current.activeRallyeId).toBeNull();
    expect(result.current.completedRallyes).toEqual(['cafeteria-crawl']);
  });
});

// E.g. a renamed rallye or the dev-only demo rallye.
describe('unknown active rallye on hydration', () => {
  it('resets an activeRallyeId that is not in the rallye data, with its group state', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeRallyeId: 'renamed-away',
        completedRallyes: ['cafeteria-crawl'],
        isGroupMode: true,
        groupMembers: ['Alice', 'Bob'],
        currentMemberIndex: 1,
      })
    );

    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    expect(result.current.activeRallyeId).toBeNull();
    expect(result.current.isGroupMode).toBe(false);
    expect(result.current.groupMembers).toEqual([]);
    expect(result.current.currentMemberIndex).toBe(0);
    expect(result.current.completedRallyes).toEqual(['cafeteria-crawl']);
  });
});

describe('waits for the challenge store to hydrate', () => {
  it('does not auto-accept while challenges are not hydrated', async () => {
    mockChallengesHydrated = false;
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    await act(() => result.current.startRallye('onboarding-tour'));

    expect(mockAccept).not.toHaveBeenCalled();
  });

  it('does not auto-complete while challenges are not hydrated', async () => {
    mockChallengesHydrated = false;
    mockStatusMap['find-mensa'] = 'completed';
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    await act(() => result.current.startRallye('cafeteria-crawl'));

    expect(result.current.activeRallyeId).toBe('cafeteria-crawl');
    expect(result.current.completedRallyes).toEqual([]);
  });
});

describe('self member', () => {
  it('persists the self sentinel and exposes a translated name', async () => {
    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    await act(() => result.current.startGroupRallye('onboarding-tour', [SELF_MEMBER, 'Alice']));

    expect(result.current.groupMembers).toEqual(['You', 'Alice']);
    expect(JSON.parse(lastPersisted()).groupMembers).toEqual([SELF_MEMBER, 'Alice']);
  });

  it('maps a legacy translated first member to the sentinel on hydration', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeRallyeId: 'onboarding-tour',
        completedRallyes: [],
        isGroupMode: true,
        groupMembers: ['Du', 'Alice'],
        currentMemberIndex: 0,
      })
    );

    const { result } = await renderHook(() => useRallyeStore(), { wrapper: RallyeProvider });

    expect(result.current.groupMembers).toEqual(['You', 'Alice']);
  });
});
