import type { LocalizedText } from './campus-pois';

// Scarf and cape share the `shoulders` slot, so only one can be worn.
export type CosmeticSlot = 'hat' | 'glasses' | 'horns' | 'hair' | 'shoulders' | 'shirt';

export const COSMETIC_SLOTS: readonly CosmeticSlot[] = [
  'hat',
  'glasses',
  'horns',
  'hair',
  'shoulders',
  'shirt',
];

export type UnlockCondition =
  | { kind: 'default' }
  | { kind: 'points'; value: number }
  | { kind: 'level'; value: number }
  | { kind: 'figures'; value: number }
  | { kind: 'rallye'; rallyeId: string };

export interface CosmeticItem {
  id: string;
  slot: CosmeticSlot;
  name: LocalizedText;
  /** GLB node toggled for visibility. */
  nodeName?: string;
  /** Torso material key (shirts only). */
  materialKey?: string;
  /** Picker emoji; a 3D canvas per tile would cost one GL context each. */
  icon?: string;
  /** Torso colour and picker swatch (shirts only). */
  color?: string;
  unlock: UnlockCondition;
}

export const cosmeticItems: CosmeticItem[] = [
  // shirt (always has a default)
  { id: 'shirt-plain', slot: 'shirt', name: { de: 'Einfaches Shirt', en: 'Plain Shirt' }, color: '#cfd8dc', materialKey: 'shirt_plain', unlock: { kind: 'default' } },
  { id: 'shirt-uni', slot: 'shirt', name: { de: 'Uni-Shirt', en: 'Uni Shirt' }, color: '#00305d', materialKey: 'shirt_uni', unlock: { kind: 'level', value: 3 } },
  { id: 'shirt-siggi', slot: 'shirt', name: { de: 'Siggi-Shirt', en: 'Siggi Shirt' }, color: '#f2a900', materialKey: 'shirt_siggi', unlock: { kind: 'points', value: 200 } },
  // hat (default = none)
  { id: 'hat-top', slot: 'hat', name: { de: 'Zylinder', en: 'Top Hat' }, icon: '🎩', nodeName: 'acc_hat_top', unlock: { kind: 'figures', value: 5 } },
  // Level 2, so the first level-up has an accessory to show.
  { id: 'hat-cowboy', slot: 'hat', name: { de: 'Cowboyhut', en: 'Cowboy Hat' }, icon: '🤠', nodeName: 'acc_hat_cowboy', unlock: { kind: 'level', value: 2 } },
  // glasses (default = none)
  { id: 'glasses-round', slot: 'glasses', name: { de: 'Runde Brille', en: 'Round Glasses' }, icon: '👓', nodeName: 'acc_glasses_round', unlock: { kind: 'points', value: 75 } },
  { id: 'glasses-classic', slot: 'glasses', name: { de: 'Klassische Brille', en: 'Classic Glasses' }, icon: '🕶️', nodeName: 'acc_glasses_classic', unlock: { kind: 'rallye', rallyeId: 'campus-tour' } },
  // horns (default = none); no horn emoji exists, so the icons show the animal
  { id: 'horns-ram', slot: 'horns', name: { de: 'Widderhörner', en: 'Ram Horns' }, icon: '🐏', nodeName: 'acc_horns_ram', unlock: { kind: 'level', value: 4 } },
  // A figures threshold must never exceed siggiFigures.length.
  { id: 'horns-antler', slot: 'horns', name: { de: 'Geweih', en: 'Antlers' }, icon: '🦌', nodeName: 'acc_horns_antler', unlock: { kind: 'figures', value: 4 } },
  // hair: the default item owns the base body's `hairTuft` node; "none" hides it.
  // Hair-component emoji (U+1F9B0..B3) render as a box alone, hence these glyphs.
  { id: 'hair-default', slot: 'hair', name: { de: 'Schopf', en: 'Tuft' }, icon: '🧑', nodeName: 'hairTuft', unlock: { kind: 'default' } },
  { id: 'hair-mohawk', slot: 'hair', name: { de: 'Irokese', en: 'Mohawk' }, icon: '🤘', nodeName: 'acc_hair_mohawk', unlock: { kind: 'points', value: 150 } },
  // shoulders: scarf or cape, never both (default = none)
  { id: 'scarf-classic', slot: 'shoulders', name: { de: 'Schal', en: 'Scarf' }, icon: '🧣', nodeName: 'acc_scarf', unlock: { kind: 'points', value: 50 } },
  { id: 'cape-hero', slot: 'shoulders', name: { de: 'Umhang', en: 'Cape' }, icon: '🧥', nodeName: 'acc_cape', unlock: { kind: 'level', value: 6 } },
];

// Demo seed: unlocked on a fresh install so every wardrobe row shows both states.
export const PRE_UNLOCKED_COSMETIC_IDS: readonly string[] = [
  'shirt-uni',
  'hat-cowboy',
  'glasses-round',
  'horns-antler',
  'scarf-classic',
];

export type Equipped = Record<CosmeticSlot, string | null>;

export interface Progress {
  points: number;
  level: number;
  figuresCollected: number;
  completedRallyeIds: readonly string[];
  /** Settings toggle: every item counts as unlocked. */
  unlockAll?: boolean;
}
