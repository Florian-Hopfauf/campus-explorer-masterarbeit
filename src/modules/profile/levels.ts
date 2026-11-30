import type { LocalizedText } from '@/data/campus-pois';

export interface LevelDef {
  threshold: number;
  title: LocalizedText;
}

// Cumulative point thresholds, ascending.
export const LEVELS: LevelDef[] = [
  { threshold: 0, title: { de: 'Erstie', en: 'Freshman' } },
  { threshold: 30, title: { de: 'Entdecker', en: 'Explorer' } },
  { threshold: 75, title: { de: 'Insider', en: 'Insider' } },
  { threshold: 150, title: { de: 'Campus-Guide', en: 'Campus Guide' } },
  { threshold: 300, title: { de: 'Campus-Profi', en: 'Campus Pro' } },
  { threshold: 500, title: { de: 'Legende', en: 'Legend' } },
];

export interface LevelInfo {
  /** 1-based. */
  level: number;
  title: LocalizedText;
  currentLevelPoints: number;
  /** Equals `currentLevelPoints` at max level; check `isMaxLevel` first. */
  nextLevelPoints: number;
  /** 0.0–1.0; 1.0 at max level. */
  progress: number;
  isMaxLevel: boolean;
}

export function computeLevel(points: number): LevelInfo {
  let levelIndex = 0;
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (points >= LEVELS[i].threshold) {
      levelIndex = i;
      break;
    }
  }

  const current = LEVELS[levelIndex];
  const next = LEVELS[levelIndex + 1];

  const currentLevelPoints = current.threshold;
  const nextLevelPoints = next ? next.threshold : current.threshold;

  let progress: number;
  if (!next) {
    progress = 1.0;
  } else {
    const range = next.threshold - current.threshold;
    progress = range > 0 ? (points - current.threshold) / range : 1.0;
  }

  return {
    level: levelIndex + 1,
    title: current.title,
    currentLevelPoints,
    nextLevelPoints,
    progress,
    isMaxLevel: !next,
  };
}
