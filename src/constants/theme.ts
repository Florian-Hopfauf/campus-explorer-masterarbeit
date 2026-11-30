import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

// University of Siegen corporate colors, from the official PowerPoint template.
export const UniCorporate = {
  blue: '#00385F',
  petrol: '#008570',
  lightGreen: '#90C685',
  grayBlue: '#657280',
  lightGray: '#E7E6E6',
} as const;

// Corporate colors for structural UI, vibrant game colors for the playful layer.
export const Palette = {
  primary: UniCorporate.blue,
  secondary: UniCorporate.petrol,
  game: '#FF6B35',
  gameDark: '#E2510F',
  accent: '#FFC43D',
  success: '#06D6A0',
  /** Emergency only, never decorative. */
  danger: '#E63946',
  /** POI marker colors. */
  landmark: '#C1440E',
  shopping: '#3F8EFC',
  culture: '#9B5DE5',
  /** Darker bottom edges (Depth.edge). */
  gameEdge: '#D9541F',
  accentEdge: '#E5A80F',
  primaryEdge: '#002A47',
  successEdge: '#05B586',
  /** Text and icons on saturated fills. */
  onColor: '#FFFFFF',
} as const;

// Light only, no dark variants.
export const Surface = {
  card: '#FFFFFF',
  cream: '#FFF9EC',
  sand: '#FFF4DC',
  mint: '#EAF6F3',
  mintStrong: '#E4F9F1',
  ice: '#F0F3F5',
  primarySoft: 'rgba(0, 56, 95, 0.06)',
} as const;

// Hard bottom edge on pressables plus two shadow levels.
export const Depth = {
  edge: 4,
  edgePressed: 1,
  raised: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  floating: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
} as const;

// Motion only at reward moments, no ambient animation.
export const Motion = {
  press: { duration: 90 },
  reward: { spring: { damping: 12, stiffness: 180 } },
  celebrate: { duration: 600 },
} as const;

export const Radii = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
