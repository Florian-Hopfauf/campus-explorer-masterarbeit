export interface AvatarPreset {
  id: string;
  emoji: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'graduate', emoji: '🎓' },
  { id: 'owl', emoji: '🦉' },
  { id: 'fox', emoji: '🦊' },
  { id: 'penguin', emoji: '🐧' },
  { id: 'frog', emoji: '🐸' },
  { id: 'star', emoji: '🌟' },
  { id: 'artist', emoji: '🎨' },
  { id: 'rocket', emoji: '🚀' },
];

export const DEFAULT_AVATAR_PRESET_ID = 'graduate';
