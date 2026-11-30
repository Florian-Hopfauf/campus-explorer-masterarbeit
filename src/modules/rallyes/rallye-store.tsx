import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useChallengeStore } from '../challenges/challenge-store';
import { useProfile } from '../profile/profile-store';
import { rallyes } from '@/data/rallyes';
import { isLockedByRallye } from './rallye-progress';

const STORAGE_KEY = 'campus-explorer:rallyes:state';

/** Language-neutral sentinel for the implicit self member, translated on read. */
export const SELF_MEMBER = '@self';

/** Names the self member was persisted under before SELF_MEMBER existed. */
const LEGACY_SELF_NAMES: ReadonlySet<string> = new Set(['Du', 'You']);

type RallyeStoreState = {
  activeRallyeId: string | null;
  completedRallyes: string[];
  /** Rallyes finished while group mode was on; feeds the teamplayer badge. */
  completedGroupRallyes: string[];
  acknowledgedRallyes: string[];
  isGroupMode: boolean;
  groupMembers: string[];
  currentMemberIndex: number;
};

// reset() restores exactly this.
const INITIAL_STATE: RallyeStoreState = {
  activeRallyeId: null,
  completedRallyes: [],
  completedGroupRallyes: [],
  acknowledgedRallyes: [],
  isGroupMode: false,
  groupMembers: [],
  currentMemberIndex: 0,
};

type RallyeContextValue = RallyeStoreState & {
  startRallye: (rallyeId: string) => void;
  /** `members` may contain SELF_MEMBER; `groupMembers` exposes it translated. */
  startGroupRallye: (rallyeId: string, members: string[]) => void;
  abandonRallye: () => void;
  acknowledgeRallye: (rallyeId: string) => void;
  /** True for the active rallye's steps after the current one. */
  isChallengeLocked: (challengeId: string) => boolean;
  reset: () => void;
  isHydrated: boolean;
};

const RallyeContext = createContext<RallyeContextValue | null>(null);

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

// A bad field falls back to its default instead of discarding the whole state.
// An unknown active rallye is dropped together with its group state.
export function sanitizeState(value: unknown): RallyeStoreState {
  if (typeof value !== 'object' || value === null) return INITIAL_STATE;
  const v = value as Record<string, unknown>;

  const activeRallyeId =
    typeof v.activeRallyeId === 'string' && rallyes.some((r) => r.id === v.activeRallyeId)
      ? v.activeRallyeId
      : null;

  const base = {
    activeRallyeId,
    completedRallyes: stringList(v.completedRallyes),
    completedGroupRallyes: stringList(v.completedGroupRallyes),
    acknowledgedRallyes: stringList(v.acknowledgedRallyes),
  };

  const groupMembers = stringList(v.groupMembers).map((member, index) =>
    index === 0 && LEGACY_SELF_NAMES.has(member) ? SELF_MEMBER : member
  );
  const isGroupMode = activeRallyeId !== null && v.isGroupMode === true && groupMembers.length > 0;
  if (!isGroupMode) {
    return { ...base, isGroupMode: false, groupMembers: [], currentMemberIndex: 0 };
  }

  const index = v.currentMemberIndex;
  const currentMemberIndex =
    typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < groupMembers.length
      ? index
      : 0;
  return { ...base, isGroupMode, groupMembers, currentMemberIndex };
}

export function RallyeProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { statusFor, accept, release, isHydrated: isChallengesHydrated } = useChallengeStore();
  const { addPoints } = useProfile();

  const [state, setState] = useState<RallyeStoreState>(INITIAL_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
  const hydrated = useRef(false);
  // Before both stores load, statusFor() answers from defaults.
  const isReady = isHydrated && isChallengesHydrated;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && stored !== null) {
          setState(sanitizeState(JSON.parse(stored)));
        }
      } catch (error) {
        console.warn('[RallyeProvider] Failed to load state:', error);
      } finally {
        if (!cancelled) {
          hydrated.current = true;
          setIsHydrated(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch((error) => {
      console.warn('[RallyeProvider] Failed to save state:', error);
    });
  }, [state]);

  // Auto-complete rallye if all challenges are done
  useEffect(() => {
    if (!isReady || !state.activeRallyeId) return;
    const activeRallye = rallyes.find((r) => r.id === state.activeRallyeId);
    if (!activeRallye) return;

    const allCompleted = activeRallye.challengeIds.every(
      (cid) => statusFor(cid) === 'completed'
    );

    if (allCompleted) {
      addPoints(activeRallye.rewardPoints);
        setState((prev) => ({
          ...prev,
          activeRallyeId: null,
          completedRallyes: Array.from(new Set([...prev.completedRallyes, activeRallye.id])),
          // Remember *how* it was finished before group mode is cleared
          // below; the teamplayer badge asks exactly this.
          completedGroupRallyes: prev.isGroupMode
            ? Array.from(new Set([...prev.completedGroupRallyes, activeRallye.id]))
            : prev.completedGroupRallyes,
          isGroupMode: false,
          groupMembers: [],
          currentMemberIndex: 0,
        }));
    }
  }, [isReady, state.activeRallyeId, statusFor, addPoints]);

  // Auto-activate the next incomplete challenge in the active rally
  useEffect(() => {
    if (!isReady || !state.activeRallyeId) return;
    const activeRallye = rallyes.find((r) => r.id === state.activeRallyeId);
    if (!activeRallye) return;

    const nextChallengeId = activeRallye.challengeIds.find(
      (cid) => statusFor(cid) !== 'completed'
    );
    if (nextChallengeId && statusFor(nextChallengeId) !== 'active') {
      accept(nextChallengeId);
    }
  }, [isReady, state.activeRallyeId, statusFor, accept]);

  // Auto-advance currentMemberIndex when a challenge is completed in group mode
  const activeRallye = state.activeRallyeId ? rallyes.find((r) => r.id === state.activeRallyeId) : null;
  const completedCount = useMemo(() => {
    if (!activeRallye) return 0;
    return activeRallye.challengeIds.filter((cid) => statusFor(cid) === 'completed').length;
  }, [activeRallye, statusFor]);

  const wasHydratedRef = useRef(false);
  const prevCompletedCountRef = useRef(0);
  const prevActiveRallyeIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    if (!wasHydratedRef.current) {
      wasHydratedRef.current = true;
      prevActiveRallyeIdRef.current = state.activeRallyeId;
      prevCompletedCountRef.current = completedCount;
      return;
    }

    if (state.activeRallyeId !== prevActiveRallyeIdRef.current) {
      prevActiveRallyeIdRef.current = state.activeRallyeId;
      prevCompletedCountRef.current = completedCount;
      return;
    }

    if (state.activeRallyeId && state.isGroupMode && state.groupMembers.length > 0) {
      if (completedCount > prevCompletedCountRef.current) {
        // The final completion ends group mode (auto-complete above) in the
        // same commit; checking `prev` keeps this from computing x % 0 = NaN.
        setState((prev) =>
          prev.isGroupMode && prev.groupMembers.length > 0
            ? { ...prev, currentMemberIndex: (prev.currentMemberIndex + 1) % prev.groupMembers.length }
            : prev
        );
      }
    }
    prevCompletedCountRef.current = completedCount;
  }, [completedCount, state.activeRallyeId, state.isGroupMode, state.groupMembers.length, isReady]);

  const selfLabel = t('profile.groupSetup.youLabel');

  const value = useMemo<RallyeContextValue>(() => {
    // statusFor/release must be in the deps, else a stale closure never
    // releases the auto-accepted challenge.
    const releaseActiveChallenge = () => {
      if (!state.activeRallyeId) return;
      const previousRallye = rallyes.find((r) => r.id === state.activeRallyeId);
      if (!previousRallye) return;
      const activeChallengeId = previousRallye.challengeIds.find(
        (cid) => statusFor(cid) === 'active'
      );
      if (activeChallengeId) release(activeChallengeId);
    };

    return {
      ...state,
      groupMembers: state.groupMembers.map((member) => (member === SELF_MEMBER ? selfLabel : member)),
      startRallye: (rallyeId) => {
        releaseActiveChallenge();
        setState((prev) => ({
          ...prev,
          activeRallyeId: rallyeId,
          isGroupMode: false,
          groupMembers: [],
          currentMemberIndex: 0,
        }));
      },
      startGroupRallye: (rallyeId, members) => {
        releaseActiveChallenge();
        setState((prev) => ({
          ...prev,
          activeRallyeId: rallyeId,
          isGroupMode: true,
          groupMembers: members,
          currentMemberIndex: 0,
        }));
      },
      abandonRallye: () => {
        releaseActiveChallenge();
        setState((prev) => ({
          ...prev,
          activeRallyeId: null,
          isGroupMode: false,
          groupMembers: [],
          currentMemberIndex: 0,
        }));
      },
      // Not before both stores are loaded: statusFor() would still answer
      // from defaults and lock the wrong steps.
      isChallengeLocked: (challengeId) =>
        isReady &&
        isLockedByRallye(challengeId, activeRallye, (id) => statusFor(id) === 'completed'),
      acknowledgeRallye: (rallyeId) =>
        setState((prev) => ({
          ...prev,
          acknowledgedRallyes: Array.from(new Set([...prev.acknowledgedRallyes, rallyeId])),
        })),
      // The caller resets the challenge store itself, so no release here.
      reset: () => setState(INITIAL_STATE),
      isHydrated,
    };
  }, [state, isHydrated, isReady, statusFor, release, selfLabel, activeRallye]);

  return <RallyeContext.Provider value={value}>{children}</RallyeContext.Provider>;
}

export function useRallyeStore(): RallyeContextValue {
  const context = useContext(RallyeContext);
  if (!context) throw new Error('useRallyeStore must be used within RallyeProvider');
  return context;
}
