import {
  COSMETIC_SLOTS,
  PRE_UNLOCKED_COSMETIC_IDS,
  cosmeticItems,
  type CosmeticItem,
  type CosmeticSlot,
  type Equipped,
  type Progress,
} from '@/data/siggi-cosmetics';

// The body's own horns: not accessories, but a hat has to hide them.
const BASE_HORN_NODES = ['hornL', 'hornR'];

export const TOGGLEABLE_NODE_NAMES = new Set([
  ...cosmeticItems.map((i) => i.nodeName).filter((n): n is string => n != null),
  ...BASE_HORN_NODES,
]);

/** Every other toggleable node hides. */
export function visibleNodeNames(equipped: Equipped): Set<string> {
  const names = new Set<string>();
  // A hat hides all horns, but only at render time: the horns slot keeps its
  // selection.
  const hatWorn = equipped.hat != null;
  if (!hatWorn && equipped.horns == null) for (const n of BASE_HORN_NODES) names.add(n);
  for (const slot of COSMETIC_SLOTS) {
    if (slot === 'horns' && hatWorn) continue;
    const id = equipped[slot];
    if (!id) continue;
    const item = cosmeticItems.find((i) => i.id === id);
    if (item?.nodeName) names.add(item.nodeName);
  }
  return names;
}

export function isUnlocked(item: CosmeticItem, progress: Progress): boolean {
  if (progress.unlockAll || PRE_UNLOCKED_COSMETIC_IDS.includes(item.id)) return true;
  switch (item.unlock.kind) {
    case 'default':
      return true;
    case 'points':
      return progress.points >= item.unlock.value;
    case 'level':
      return progress.level >= item.unlock.value;
    case 'figures':
      return progress.figuresCollected >= item.unlock.value;
    case 'rallye':
      return progress.completedRallyeIds.includes(item.unlock.rallyeId);
  }
}

export function unlockedItems(slot: CosmeticSlot, progress: Progress): CosmeticItem[] {
  return cosmeticItems.filter((i) => i.slot === slot && isUnlocked(i, progress));
}

/** Null if the slot may be empty (all but shirt). */
export function defaultItemId(slot: CosmeticSlot): string | null {
  const found = cosmeticItems.find((i) => i.slot === slot && i.unlock.kind === 'default');
  return found ? found.id : null;
}

export function emptyEquipped(): Equipped {
  return COSMETIC_SLOTS.reduce((acc, slot) => {
    acc[slot] = defaultItemId(slot);
    return acc;
  }, {} as Equipped);
}

/** Invalid or locked slots fall back to the slot default; null stays null. */
export function sanitizeEquipped(equipped: unknown, progress: Progress): Equipped {
  const result = emptyEquipped();
  if (typeof equipped !== 'object' || equipped === null) return result;
  const input = equipped as Record<string, unknown>;
  for (const slot of COSMETIC_SLOTS) {
    const id = input[slot];
    if (id === null) {
      result[slot] = null;
      continue;
    }
    if (typeof id !== 'string') continue; // keep default
    const item = cosmeticItems.find((i) => i.id === id && i.slot === slot);
    if (item && isUnlocked(item, progress)) {
      result[slot] = id;
    }
  }
  return result;
}

export function unlockProgress(
  item: CosmeticItem,
  progress: Progress
): { done: number; total: number; isUnlocked: boolean } {
  const unlocked = isUnlocked(item, progress);
  switch (item.unlock.kind) {
    case 'points':
    case 'level':
    case 'figures': {
      const current = {
        points: progress.points,
        level: progress.level,
        figures: progress.figuresCollected,
      }[item.unlock.kind];
      return { done: Math.min(current, item.unlock.value), total: item.unlock.value, isUnlocked: unlocked };
    }
    case 'rallye':
      return { done: unlocked ? 1 : 0, total: 1, isUnlocked: unlocked };
    case 'default':
      return { done: 1, total: 1, isUnlocked: true };
  }
}
