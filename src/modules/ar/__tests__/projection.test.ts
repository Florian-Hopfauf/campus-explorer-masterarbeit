import {
  figureInSight,
  normalizeAngle,
  relativeBearing,
  smoothHeading,
} from '@/modules/ar/projection';

describe('normalizeAngle', () => {
  it('maps angles into [-180, 180)', () => {
    expect(normalizeAngle(0)).toBe(0);
    expect(normalizeAngle(190)).toBe(-170);
    expect(normalizeAngle(-190)).toBe(170);
    expect(normalizeAngle(360)).toBe(0);
    expect(normalizeAngle(180)).toBe(-180);
  });
});

describe('relativeBearing', () => {
  it('is zero when looking straight at the target', () => {
    expect(relativeBearing(90, 90)).toBe(0);
  });

  it('handles the 360° wrap in both directions', () => {
    expect(relativeBearing(350, 10)).toBe(20);
    expect(relativeBearing(10, 350)).toBe(-20);
  });
});

describe('smoothHeading', () => {
  it('adopts the first sample as-is', () => {
    expect(smoothHeading(null, 123)).toBe(123);
  });

  it('moves a fraction toward the new sample', () => {
    expect(smoothHeading(0, 10, 0.5)).toBe(5);
  });

  it('smooths across the 0°/360° wrap without spinning backwards', () => {
    expect(smoothHeading(350, 10, 0.5)).toBe(0); // 350 + 0.5·(+20) → 360 → 0
    expect(smoothHeading(10, 350, 0.5)).toBe(0); // 10 + 0.5·(−20) → 0
  });
});

describe('figureInSight', () => {
  it('shows a figure within a generous window, across the 0°/360° wrap', () => {
    expect(figureInSight(0, 50, false)).toBe(true);
    expect(figureInSight(350, 30, false)).toBe(true);
    expect(figureInSight(0, 51, false)).toBe(false);
  });

  it('keeps a sighted figure until the user turns clearly away (hysteresis)', () => {
    expect(figureInSight(0, 60, true)).toBe(true);
    expect(figureInSight(0, 60, false)).toBe(false);
    expect(figureInSight(0, 71, true)).toBe(false);
  });
});
