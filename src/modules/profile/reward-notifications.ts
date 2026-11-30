import { cosmeticItems, type CosmeticItem } from '@/data/siggi-cosmetics';

import { computeLevel } from './levels';

// A level-up gets the full overlay (listing its unlocks); a cosmetic unlock
// without a level change gets a smaller notification.

export interface LevelUpNotification {
  oldPoints: number;
  newPoints: number;
}

export interface CosmeticUnlockNotification {
  itemIds: string[];
}

export interface RewardNotifications {
  levelUp: LevelUpNotification | null;
  cosmeticUnlock: CosmeticUnlockNotification | null;
}

export const NO_REWARD_NOTIFICATIONS: RewardNotifications = { levelUp: null, cosmeticUnlock: null };

// Raw conditions, not isUnlocked(): the "unlock everything" toggle would hide
// every notification.
function conditionMetAt(item: CosmeticItem, points: number): boolean {
  switch (item.unlock.kind) {
    case 'points':
      return points >= item.unlock.value;
    case 'level':
      return computeLevel(points).level >= item.unlock.value;
    default:
      return false;
  }
}

/** Cosmetics whose points/level condition turns true between the two totals. */
export function cosmeticsUnlockedBetween(oldPoints: number, newPoints: number): CosmeticItem[] {
  return cosmeticItems.filter(
    (item) => !conditionMetAt(item, oldPoints) && conditionMetAt(item, newPoints)
  );
}

/** Returns `current` unchanged when there is nothing new to announce. */
export function nextRewardNotifications(
  current: RewardNotifications,
  oldPoints: number,
  newPoints: number
): RewardNotifications {
  if (newPoints <= oldPoints) return current;

  const leveledUp = computeLevel(newPoints).level > computeLevel(oldPoints).level;
  if (leveledUp || current.levelUp) {
    // A pending level-up grows to cover the new points: one celebration, not two.
    return {
      ...current,
      levelUp: { oldPoints: current.levelUp?.oldPoints ?? oldPoints, newPoints },
    };
  }

  const unlockedIds = cosmeticsUnlockedBetween(oldPoints, newPoints).map((item) => item.id);
  if (unlockedIds.length === 0) return current;

  const pendingIds = current.cosmeticUnlock?.itemIds ?? [];
  return {
    ...current,
    cosmeticUnlock: {
      itemIds: [...pendingIds, ...unlockedIds.filter((id) => !pendingIds.includes(id))],
    },
  };
}
