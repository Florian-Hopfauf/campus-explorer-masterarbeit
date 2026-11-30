import { cosmeticItems, type Equipped, type Progress } from '@/data/siggi-cosmetics';
import {
  isUnlocked,
  unlockedItems,
  defaultItemId,
  sanitizeEquipped,
  unlockProgress,
  visibleNodeNames,
} from '../cosmetics';

const base: Progress = { points: 0, level: 1, figuresCollected: 0, completedRallyeIds: [] };
const item = (id: string) => cosmeticItems.find((i) => i.id === id)!;

describe('visibleNodeNames', () => {
  const dressed = (over: Partial<Equipped>): Equipped => ({
    hat: null,
    glasses: null,
    horns: null,
    hair: 'hair-default',
    shoulders: null,
    shirt: 'shirt-plain',
    ...over,
  });

  it('shows the body\'s own horns when no hat is worn', () => {
    const names = visibleNodeNames(dressed({}));
    expect(names).toContain('hornL');
    expect(names).toContain('hornR');
  });
  it('hides the body\'s own horns under a hat', () => {
    const names = visibleNodeNames(dressed({ hat: 'hat-top' }));
    expect(names).toContain('acc_hat_top');
    expect(names).not.toContain('hornL');
    expect(names).not.toContain('hornR');
  });
  it('shows only the equipped horns, not the base horns, when no hat is worn', () => {
    const names = visibleNodeNames(dressed({ horns: 'horns-ram' }));
    expect(names).toContain('acc_horns_ram');
    expect(names).not.toContain('hornL');
    expect(names).not.toContain('hornR');
  });
  it('hides equipped horns under a hat without unequipping them', () => {
    const equipped = dressed({ hat: 'hat-top', horns: 'horns-antler' });
    expect(visibleNodeNames(equipped)).not.toContain('acc_horns_antler');
    // the selection survives; taking the hat off brings them back
    expect(equipped.horns).toBe('horns-antler');
    expect(visibleNodeNames({ ...equipped, hat: null })).toContain('acc_horns_antler');
  });
  it('leaves other slots alone under a hat', () => {
    const names = visibleNodeNames(dressed({ hat: 'hat-top', shoulders: 'cape-hero' }));
    expect(names).toContain('acc_cape');
    expect(names).toContain('hairTuft');
  });
});

describe('picker previews', () => {
  // Guards the wardrobe tiles: an item without either would render blank.
  it('every item has a preview — a shirt colour or an accessory icon', () => {
    const missing = cosmeticItems.filter((i) => !i.color && !i.icon).map((i) => i.id);
    expect(missing).toEqual([]);
  });
  it('shirts carry the colour the model paints on the torso', () => {
    for (const shirt of cosmeticItems.filter((i) => i.slot === 'shirt')) {
      expect(shirt.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});

describe('isUnlocked', () => {
  it('default items are always unlocked', () => {
    expect(isUnlocked(item('shirt-plain'), base)).toBe(true);
  });
  it('points condition: locked below, unlocked at threshold', () => {
    expect(isUnlocked(item('hair-mohawk'), { ...base, points: 149 })).toBe(false);
    expect(isUnlocked(item('hair-mohawk'), { ...base, points: 150 })).toBe(true);
  });
  it('level condition respects the boundary', () => {
    expect(isUnlocked(item('horns-ram'), { ...base, level: 3 })).toBe(false);
    expect(isUnlocked(item('horns-ram'), { ...base, level: 4 })).toBe(true);
  });
  it('figures condition respects the boundary', () => {
    expect(isUnlocked(item('hat-top'), { ...base, figuresCollected: 4 })).toBe(false);
    expect(isUnlocked(item('hat-top'), { ...base, figuresCollected: 5 })).toBe(true);
  });
  it('rallye condition needs the id present', () => {
    expect(isUnlocked(item('glasses-classic'), base)).toBe(false);
    expect(isUnlocked(item('glasses-classic'), { ...base, completedRallyeIds: ['campus-tour'] })).toBe(true);
  });
});

describe('unlockedItems', () => {
  // shirt-uni is in the demo seed (PRE_UNLOCKED_COSMETIC_IDS), shirt-siggi not.
  it('returns only unlocked items for a slot', () => {
    const ids = unlockedItems('shirt', base).map((i) => i.id);
    expect(ids).toEqual(['shirt-plain', 'shirt-uni']);
  });
});

describe('defaultItemId', () => {
  it('shirt has a default', () => expect(defaultItemId('shirt')).toBe('shirt-plain'));
  it('hat has no default (null)', () => expect(defaultItemId('hat')).toBeNull());
  // hair has a base-body mesh; bald stays reachable as "none".
  it('hair defaults to the natural tuft', () => expect(defaultItemId('hair')).toBe('hair-default'));
});

// "no accessories": the default hair is part of the base body, not an accessory.
const emptyAccessories = {
  hat: null,
  glasses: null,
  horns: null,
  hair: 'hair-default',
  shoulders: null,
};

describe('sanitizeEquipped', () => {
  it('resets a locked item to the slot default', () => {
    const result = sanitizeEquipped({ ...emptyAccessories, shirt: 'shirt-siggi' }, base);
    expect(result.shirt).toBe('shirt-plain');
  });
  it('keeps an unlocked item', () => {
    const p = { ...base, level: 3 };
    expect(sanitizeEquipped({ ...emptyAccessories, shirt: 'shirt-uni' }, p).shirt).toBe('shirt-uni');
  });
  it('keeps null for an optional slot', () => {
    expect(sanitizeEquipped({ ...emptyAccessories, shirt: 'shirt-plain' }, base).hat).toBeNull();
  });
  it('coerces corrupt input to a full default map', () => {
    expect(sanitizeEquipped('garbage', base)).toEqual({ ...emptyAccessories, shirt: 'shirt-plain' });
  });
});

describe('unlockProgress', () => {
  it('reports done/total for a figures item', () => {
    expect(unlockProgress(item('hat-top'), { ...base, figuresCollected: 2 })).toEqual({ done: 2, total: 5, isUnlocked: false });
  });
});
