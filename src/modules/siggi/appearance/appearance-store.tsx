import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { type CosmeticSlot, type Equipped, type Progress } from '@/data/siggi-cosmetics';
import { useProfile } from '@/modules/profile/profile-store';
import { computeLevel } from '@/modules/profile/levels';
import { useFigureStore } from '@/modules/siggi/figure-store';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';
import { emptyEquipped, sanitizeEquipped } from './cosmetics';

// Stores only the equip choices; progress is read from the other stores.

// v2: under v1 `hair: null` meant untouched, now it means bald.
const STORAGE_KEY = 'campus-explorer:siggi:appearance:v2';
// Demo tool. Reward notifications ignore it, so toggling fires no unlock toasts.
const UNLOCK_ALL_KEY = 'campus-explorer:siggi:appearance:unlock-all';

type AppearanceState = {
  equipped: Equipped;
  equippedId: (slot: CosmeticSlot) => string | null;
  equip: (slot: CosmeticSlot, itemId: string | null) => void;
  progress: Progress;
  isHydrated: boolean;
  unlockAll: boolean;
  setUnlockAll: (on: boolean) => void;
  resetEquipped: () => void;
};

const AppearanceContext = createContext<AppearanceState | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const { points, isHydrated: profileHydrated } = useProfile();
  const { collectedCount, isHydrated: figureHydrated } = useFigureStore();
  const { completedRallyes, isHydrated: rallyeHydrated } = useRallyeStore();

  const [unlockAll, setUnlockAllState] = useState(false);
  const progress: Progress = useMemo(
    () => ({
      points,
      level: computeLevel(points).level,
      figuresCollected: collectedCount,
      completedRallyeIds: completedRallyes,
      unlockAll,
    }),
    [points, collectedCount, completedRallyes, unlockAll]
  );

  const upstreamHydrated = profileHydrated && figureHydrated && rallyeHydrated;

  const [rawEquipped, setRawEquipped] = useState<Equipped>(emptyEquipped());
  const [isHydrated, setIsHydrated] = useState(false);
  const hydrated = useRef(false);
  // Equips made before loading finished win over the stored values.
  const earlyEquips = useRef<Partial<Equipped>>({});

  // Sanitizing before upstream hydration would see zero progress and revert
  // real unlocks.
  useEffect(() => {
    if (!upstreamHydrated || hydrated.current) return;
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const storedUnlockAll = (await AsyncStorage.getItem(UNLOCK_ALL_KEY)) === 'true';
        if (!cancelled && storedUnlockAll) setUnlockAllState(true);
        if (!cancelled && stored !== null) {
          setRawEquipped({
            ...sanitizeEquipped(JSON.parse(stored), { ...progress, unlockAll: storedUnlockAll }),
            ...earlyEquips.current,
          });
        }
      } catch (error) {
        console.warn('[AppearanceProvider] Failed to load appearance from storage:', error);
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
  }, [upstreamHydrated, progress]);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(rawEquipped)).catch((error) => {
      console.warn('[AppearanceProvider] Failed to save appearance to storage:', error);
    });
  }, [rawEquipped]);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(UNLOCK_ALL_KEY, String(unlockAll)).catch((error) => {
      console.warn('[AppearanceProvider] Failed to save unlock-all flag:', error);
    });
  }, [unlockAll]);

  // Re-sanitized live because progress can be reset; rawEquipped keeps the
  // choice for when the item unlocks again.
  const equipped = useMemo(
    () => sanitizeEquipped(rawEquipped, progress),
    [rawEquipped, progress]
  );

  const value = useMemo<AppearanceState>(
    () => ({
      equipped,
      equippedId: (slot) => equipped[slot],
      equip: (slot, itemId) => {
        if (!hydrated.current) earlyEquips.current[slot] = itemId;
        setRawEquipped((prev) => ({ ...prev, [slot]: itemId }));
      },
      progress,
      isHydrated,
      unlockAll,
      setUnlockAll: setUnlockAllState,
      resetEquipped: () => {
        earlyEquips.current = {};
        setRawEquipped(emptyEquipped());
      },
    }),
    [equipped, progress, isHydrated, unlockAll]
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceState {
  const context = useContext(AppearanceContext);
  if (!context) {
    throw new Error('useAppearance must be used within an AppearanceProvider');
  }
  return context;
}
