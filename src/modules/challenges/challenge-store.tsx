import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

// An id absent from the status map means 'available'. A timer-start entry means
// the timed variant was chosen; accept/decline/release clear stale entries.

const STORAGE_KEY = 'campus-explorer:challenges:statuses';
const TIMER_STORAGE_KEY = 'campus-explorer:challenges:timerStarts';

export type ChallengeStatus = 'available' | 'active' | 'declined' | 'completed';

type StatusMap = Record<string, ChallengeStatus>;
type TimerStartMap = Record<string, number>;

const VALID_STATUSES: ReadonlySet<string> = new Set<string>([
  'available',
  'active',
  'declined',
  'completed',
]);

function isValidStatusMap(value: unknown): value is StatusMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every(
    (v) => typeof v === 'string' && VALID_STATUSES.has(v)
  );
}

function isValidTimerStartMap(value: unknown): value is TimerStartMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every((v) => typeof v === 'number');
}

export function withStatus(
  statuses: StatusMap,
  challengeId: string,
  status: ChallengeStatus
): StatusMap {
  return { ...statuses, [challengeId]: status };
}

export function withTimerStart(
  starts: TimerStartMap,
  challengeId: string,
  startedAt: number
): TimerStartMap {
  return { ...starts, [challengeId]: startedAt };
}

export function withoutTimerStart(starts: TimerStartMap, challengeId: string): TimerStartMap {
  if (!(challengeId in starts)) return starts;
  const next = { ...starts };
  delete next[challengeId];
  return next;
}

type ChallengeStoreState = {
  statusFor: (challengeId: string) => ChallengeStatus;
  startedAtFor: (challengeId: string) => number | undefined;
  accept: (challengeId: string) => void;
  acceptTimed: (challengeId: string) => void;
  decline: (challengeId: string) => void;
  complete: (challengeId: string) => void;
  release: (challengeId: string) => void;
  /** Restores DEFAULT_STATUSES (not {}) and clears all timer starts. */
  reset: () => void;
  isHydrated: boolean;
};

const ChallengeContext = createContext<ChallengeStoreState | null>(null);

const DEFAULT_STATUSES: StatusMap = {
  'find-mensa': 'completed', // Completes cafeteria-crawl
  'find-library': 'completed', // Puts library-explorer in progress
};

const DEFAULT_TIMER_STARTS: TimerStartMap = {};

export function ChallengeProvider({ children }: { children: ReactNode }) {
  const [statuses, setStatuses] = useState<StatusMap>(DEFAULT_STATUSES);
  const [timerStarts, setTimerStarts] = useState<TimerStartMap>(DEFAULT_TIMER_STARTS);
  const [isHydrated, setIsHydrated] = useState(false);

  // Don't persist the default before the stored value has loaded.
  const hydrated = useRef(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // One try/catch per key, so a corrupted value doesn't drop the other one.
      const [storedStatuses, storedTimerStarts] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(TIMER_STORAGE_KEY),
      ]).catch((error): [string | null, string | null] => {
        console.warn('[ChallengeProvider] Failed to read from storage:', error);
        return [null, null];
      });

      if (!cancelled && storedStatuses !== null) {
        try {
          const parsed: unknown = JSON.parse(storedStatuses);
          if (isValidStatusMap(parsed)) {
            setStatuses({ ...DEFAULT_STATUSES, ...parsed });
          }
          // else: corrupted data → keep default ({})
        } catch (error) {
          console.warn('[ChallengeProvider] Failed to load statuses from storage:', error);
        }
      }
      if (!cancelled && storedTimerStarts !== null) {
        try {
          const parsed: unknown = JSON.parse(storedTimerStarts);
          if (isValidTimerStartMap(parsed)) {
            setTimerStarts({ ...DEFAULT_TIMER_STARTS, ...parsed });
          }
          // else: corrupted data → keep default ({})
        } catch (error) {
          console.warn('[ChallengeProvider] Failed to load timer starts from storage:', error);
        }
      }

      if (!cancelled) {
        hydrated.current = true;
        setIsHydrated(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;

    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(statuses)).catch((error) => {
      console.warn('[ChallengeProvider] Failed to save statuses to storage:', error);
    });
  }, [statuses]);

  useEffect(() => {
    if (!hydrated.current) return;

    AsyncStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timerStarts)).catch((error) => {
      console.warn('[ChallengeProvider] Failed to save timer starts to storage:', error);
    });
  }, [timerStarts]);

  const value = useMemo<ChallengeStoreState>(
    () => ({
      statusFor: (challengeId) => statuses[challengeId] ?? 'available',
      startedAtFor: (challengeId) => timerStarts[challengeId],
      accept: (challengeId) => {
        setStatuses((prev) => withStatus(prev, challengeId, 'active'));
        setTimerStarts((prev) => withoutTimerStart(prev, challengeId));
      },
      acceptTimed: (challengeId) => {
        setStatuses((prev) => withStatus(prev, challengeId, 'active'));
        setTimerStarts((prev) => withTimerStart(prev, challengeId, Date.now()));
      },
      decline: (challengeId) => {
        setStatuses((prev) => withStatus(prev, challengeId, 'declined'));
        setTimerStarts((prev) => withoutTimerStart(prev, challengeId));
      },
      complete: (challengeId) =>
        setStatuses((prev) => withStatus(prev, challengeId, 'completed')),
      release: (challengeId) => {
        setStatuses((prev) =>
          prev[challengeId] === 'active' ? withStatus(prev, challengeId, 'available') : prev
        );
        setTimerStarts((prev) => withoutTimerStart(prev, challengeId));
      },
      reset: () => {
        setStatuses(DEFAULT_STATUSES);
        setTimerStarts(DEFAULT_TIMER_STARTS);
      },
      isHydrated,
    }),
    [statuses, timerStarts, isHydrated]
  );

  return (
    <ChallengeContext.Provider value={value}>{children}</ChallengeContext.Provider>
  );
}

export function useChallengeStore(): ChallengeStoreState {
  const context = useContext(ChallengeContext);
  if (!context) {
    throw new Error('useChallengeStore must be used within a ChallengeProvider');
  }
  return context;
}
