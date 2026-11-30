import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { avatarPhotoExists } from './avatar-file';
import { DEFAULT_AVATAR_PRESET_ID } from './avatar-presets';
import {
  NO_REWARD_NOTIFICATIONS,
  nextRewardNotifications,
  type CosmeticUnlockNotification,
  type LevelUpNotification,
  type RewardNotifications,
} from './reward-notifications';

export type { CosmeticUnlockNotification, LevelUpNotification } from './reward-notifications';

const POINTS_STORAGE_KEY = 'campus-explorer:profile:points';
const AVATAR_STORAGE_KEY = 'campus-explorer:profile:avatar';
const NAME_STORAGE_KEY = 'campus-explorer:profile:name';

export function applyPoints(current: number, amount: number): number {
  return Math.max(0, current + amount);
}

export type AvatarState = { type: 'preset'; id: string } | { type: 'photo'; uri: string };

const DEFAULT_AVATAR: AvatarState = { type: 'preset', id: DEFAULT_AVATAR_PRESET_ID };

function isValidAvatar(value: unknown): value is AvatarState {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (v.type === 'preset') return typeof v.id === 'string';
  if (v.type === 'photo') return typeof v.uri === 'string';
  return false;
}

type ProfileState = {
  name: string | null;
  setName: (name: string | null) => void;
  points: number;
  addPoints: (amount: number) => void;
  avatar: AvatarState;
  setAvatar: (avatar: AvatarState) => void;
  levelUpNotification: LevelUpNotification | null;
  dismissLevelUp: () => void;
  /** Points-based cosmetic unlock without a level change. */
  cosmeticUnlockNotification: CosmeticUnlockNotification | null;
  dismissCosmeticUnlock: () => void;
  /** Resets points and notifications; the avatar is kept on purpose. */
  reset: () => void;
  isHydrated: boolean;
};

const ProfileContext = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState<string | null>(null);
  const [points, setPoints] = useState(0);
  const [avatar, setAvatar] = useState<AvatarState>(DEFAULT_AVATAR);
  const [notifications, setNotifications] = useState<RewardNotifications>(NO_REWARD_NOTIFICATIONS);
  const [isHydrated, setIsHydrated] = useState(false);

  // Don't persist the default before the stored value has loaded.
  const hydrated = useRef(false);
  // Lets addPoints compare levels outside a state updater (StrictMode runs
  // updaters twice).
  const pointsRef = useRef(0);
  // Points added before hydration, merged onto the stored total.
  const pendingDelta = useRef(0);

  // Stable identity: consumers list addPoints in effect deps.
  const addPoints = useCallback((amount: number) => {
    const prev = pointsRef.current;
    const next = applyPoints(prev, amount);
    pointsRef.current = next;
    setPoints(next);
    if (!hydrated.current) {
      // Announced once the stored base is known.
      pendingDelta.current += amount;
      return;
    }
    setNotifications((current) => nextRewardNotifications(current, prev, next));
  }, []);

  const dismissLevelUp = useCallback(() => {
    setNotifications((current) => ({ ...current, levelUp: null }));
  }, []);

  const dismissCosmeticUnlock = useCallback(() => {
    setNotifications((current) => ({ ...current, cosmeticUnlock: null }));
  }, []);

  const reset = useCallback(() => {
    pointsRef.current = 0;
    setPoints(0);
    setNotifications(NO_REWARD_NOTIFICATIONS);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      let storedBase = 0;
      try {
        const [storedName, storedPoints, storedAvatar] = await Promise.all([
          AsyncStorage.getItem(NAME_STORAGE_KEY),
          AsyncStorage.getItem(POINTS_STORAGE_KEY),
          AsyncStorage.getItem(AVATAR_STORAGE_KEY),
        ]);
        if (!cancelled && storedName !== null) {
          setName(storedName);
        }
        if (!cancelled && storedPoints !== null) {
          const parsed = Number(storedPoints);
          if (Number.isFinite(parsed) && parsed >= 0) {
            storedBase = parsed;
          }
        }
        if (!cancelled && storedAvatar !== null) {
          const parsed: unknown = JSON.parse(storedAvatar);
          // A photo whose file is gone would render as an empty circle.
          const usable =
            isValidAvatar(parsed) &&
            (parsed.type === 'preset' || (await avatarPhotoExists(parsed.uri)));
          if (usable && !cancelled) {
            setAvatar(parsed);
          }
        }
      } catch (error) {
        console.warn('[ProfileProvider] Failed to load profile from storage:', error);
      } finally {
        if (!cancelled) {
          const merged = applyPoints(storedBase, pendingDelta.current);
          pendingDelta.current = 0;
          pointsRef.current = merged;
          setPoints(merged);
          setNotifications((current) => nextRewardNotifications(current, storedBase, merged));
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

    if (name === null) {
      AsyncStorage.removeItem(NAME_STORAGE_KEY).catch((error) => {
        console.warn('[ProfileProvider] Failed to remove name from storage:', error);
      });
    } else {
      AsyncStorage.setItem(NAME_STORAGE_KEY, name).catch((error) => {
        console.warn('[ProfileProvider] Failed to save name to storage:', error);
      });
    }
  }, [name]);

  // isHydrated is a dep so a total merged during hydration still gets written.
  useEffect(() => {
    if (!hydrated.current) return;

    AsyncStorage.setItem(POINTS_STORAGE_KEY, String(points)).catch((error) => {
      console.warn('[ProfileProvider] Failed to save points to storage:', error);
    });
  }, [points, isHydrated]);

  useEffect(() => {
    if (!hydrated.current) return;

    AsyncStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(avatar)).catch((error) => {
      console.warn('[ProfileProvider] Failed to save avatar to storage:', error);
    });
  }, [avatar]);

  const value = useMemo<ProfileState>(
    () => ({
      name,
      setName,
      points,
      addPoints,
      avatar,
      setAvatar,
      levelUpNotification: notifications.levelUp,
      dismissLevelUp,
      cosmeticUnlockNotification: notifications.cosmeticUnlock,
      dismissCosmeticUnlock,
      reset,
      isHydrated,
    }),
    [
      name,
      points,
      addPoints,
      avatar,
      notifications,
      dismissLevelUp,
      dismissCosmeticUnlock,
      reset,
      isHydrated,
    ]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileState {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
}
