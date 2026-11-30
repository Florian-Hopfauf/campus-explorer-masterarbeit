import { computeLevel, LEVELS } from '@/modules/profile/levels';

describe('computeLevel — level boundaries', () => {
  it('starts every player at level 1 (Freshman) with zero points', () => {
    const info = computeLevel(0);
    expect(info.level).toBe(1);
    expect(info.title).toEqual({ de: 'Erstie', en: 'Freshman' });
    expect(info.currentLevelPoints).toBe(0);
    expect(info.nextLevelPoints).toBe(30);
  });

  it('promotes exactly at a threshold, not one point before', () => {
    // Level 2 begins at 30 points.
    expect(computeLevel(29).level).toBe(1);
    expect(computeLevel(30).level).toBe(2);
  });

  it('maps every threshold to its 1-based level and title', () => {
    LEVELS.forEach((def, i) => {
      const info = computeLevel(def.threshold);
      expect(info.level).toBe(i + 1);
      expect(info.title).toEqual(def.title);
      expect(info.currentLevelPoints).toBe(def.threshold);
    });
  });

  it('gives every level a title in both languages', () => {
    for (const def of LEVELS) {
      const { title } = computeLevel(def.threshold);
      expect(title.de).toBeTruthy();
      expect(title.en).toBeTruthy();
    }
  });
});

describe('computeLevel — progress toward next level', () => {
  it('reports 0 progress right after a promotion', () => {
    // 30 points = start of level 2; nothing gained toward level 3 yet.
    expect(computeLevel(30).progress).toBe(0);
  });

  it('reports the fractional progress between two thresholds', () => {
    // Level 1 spans 0..30; 15 points is halfway.
    expect(computeLevel(15).progress).toBeCloseTo(0.5);
    // Level 5 spans 300..500; 400 points is halfway.
    expect(computeLevel(400).progress).toBeCloseTo(0.5);
  });

  it('exposes the next threshold as the goalpost', () => {
    const info = computeLevel(100); // level 3 (Insider), 75..150
    expect(info.currentLevelPoints).toBe(75);
    expect(info.nextLevelPoints).toBe(150);
  });
});

describe('computeLevel — max level', () => {
  const MAX = LEVELS[LEVELS.length - 1];

  it('caps at the last level with full progress', () => {
    const info = computeLevel(MAX.threshold);
    expect(info.level).toBe(LEVELS.length);
    expect(info.title).toEqual(MAX.title);
    expect(info.progress).toBe(1.0);
  });

  it('stays at max level and full progress well past the top threshold', () => {
    const info = computeLevel(MAX.threshold + 1000);
    expect(info.level).toBe(LEVELS.length);
    expect(info.progress).toBe(1.0);
    expect(info.nextLevelPoints).toBe(info.currentLevelPoints);
    expect(info.isMaxLevel).toBe(true);
  });

  it('flags only the last level as max level', () => {
    LEVELS.forEach((def, i) => {
      expect(computeLevel(def.threshold).isMaxLevel).toBe(i === LEVELS.length - 1);
    });
  });
});
