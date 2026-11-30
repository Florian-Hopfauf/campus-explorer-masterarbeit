import { campusPois } from '@/data/campus-pois';
import { campusShortcuts } from '@/data/campus-shortcuts';
import { distanceMeters } from '@/modules/challenges/proximity';

describe('campusShortcuts', () => {
  it('has unique ids', () => {
    const ids = campusShortcuts.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('are real paths near Campus Unteres Schloss (no stray coordinates)', () => {
    const usA = campusPois.find((p) => p.id === 'us-a')!;
    for (const shortcut of campusShortcuts) {
      expect(shortcut.coordinates.length).toBeGreaterThanOrEqual(2);
      for (const c of shortcut.coordinates) {
        expect(distanceMeters(c, usA.coordinate)).toBeLessThan(500);
      }
    }
  });
});
