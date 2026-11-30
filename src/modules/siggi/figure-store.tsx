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

import { PRE_COLLECTED_FIGURE_IDS, siggiFigures } from '@/data/siggi-figures';

// Points/challenge wiring lives at the collect call site, not here.

const STORAGE_KEY = 'campus-explorer:siggi:collectedFigures';

const KNOWN_FIGURE_IDS = new Set(siggiFigures.map((f) => f.id));

const SEEDED_IDS = PRE_COLLECTED_FIGURE_IDS.filter((id) => KNOWN_FIGURE_IDS.has(id));

/** Unknown ids are dropped so a removed figure can't wedge the store. */
function sanitizeCollected(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (!value.every((v) => typeof v === 'string')) return null;
  return value.filter((id) => KNOWN_FIGURE_IDS.has(id));
}

/** The demo seed always counts as collected, even after a reset. */
function withSeed(collected: readonly string[]): string[] {
  return [...SEEDED_IDS, ...collected.filter((id) => !SEEDED_IDS.includes(id))];
}

type FigureStoreState = {
  collectedFigureIds: string[];
  isCollected: (figureId: string) => boolean;
  collect: (figureId: string) => void;
  collectedCount: number;
  reset: () => void;
  isHydrated: boolean;
};

const FigureContext = createContext<FigureStoreState | null>(null);

export function FigureProvider({ children }: { children: ReactNode }) {
  const [collected, setCollected] = useState<string[]>(() => withSeed([]));
  const [isHydrated, setIsHydrated] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && stored !== null) {
          const sanitized = sanitizeCollected(JSON.parse(stored));
          if (sanitized !== null) {
            // Merge: keep figures caught before the read finished.
            setCollected((prev) => withSeed([...new Set([...sanitized, ...prev])]));
          }
        }
      } catch (error) {
        console.warn('[FigureProvider] Failed to load figures from storage:', error);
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
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(collected)).catch((error) => {
      console.warn('[FigureProvider] Failed to save figures to storage:', error);
    });
  }, [collected]);

  const value = useMemo<FigureStoreState>(
    () => ({
      collectedFigureIds: collected,
      isCollected: (figureId) => collected.includes(figureId),
      collect: (figureId) =>
        setCollected((prev) => (prev.includes(figureId) ? prev : [...prev, figureId])),
      collectedCount: collected.length,
      reset: () => setCollected(withSeed([])),
      isHydrated,
    }),
    [collected, isHydrated]
  );

  return <FigureContext.Provider value={value}>{children}</FigureContext.Provider>;
}

export function useFigureStore(): FigureStoreState {
  const context = useContext(FigureContext);
  if (!context) {
    throw new Error('useFigureStore must be used within a FigureProvider');
  }
  return context;
}
