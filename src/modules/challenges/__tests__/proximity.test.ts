import {
  CHECK_IN_RADIUS_METERS,
  distanceMeters,
  isWithinCheckInRange,
} from '@/modules/challenges/proximity';
import { ARRIVAL_RADIUS_METERS } from '@/modules/map/navigation/route-steps';

describe('distanceMeters', () => {
  it('is zero for the same point', () => {
    expect(distanceMeters([8.0221, 50.8742], [8.0221, 50.8742])).toBe(0);
  });

  it('matches a known short distance (~111m per 0.001° latitude)', () => {
    const distance = distanceMeters([8.0221, 50.8742], [8.0221, 50.8752]);
    expect(distance).toBeGreaterThan(105);
    expect(distance).toBeLessThan(115);
  });
});

describe('isWithinCheckInRange', () => {
  it('is true at the exact target coordinate', () => {
    expect(isWithinCheckInRange([8.0221, 50.8742], [8.0221, 50.8742])).toBe(true);
  });

  it('is true just inside the radius', () => {
    // ~0.0002° latitude is roughly 22m, inside the 25m radius.
    expect(isWithinCheckInRange([8.0221, 50.8742], [8.0221, 50.8744])).toBe(true);
  });

  it('is false well outside the radius', () => {
    expect(isWithinCheckInRange([8.0221, 50.8742], [8.0221, 50.88])).toBe(false);
  });

  it('exposes the radius used', () => {
    expect(CHECK_IN_RADIUS_METERS).toBe(25);
  });

  it('stays above the navigation arrival radius', () => {
    // The arrival card carries the check-in: "arrived" must imply "in range".
    expect(ARRIVAL_RADIUS_METERS).toBeLessThan(CHECK_IN_RADIUS_METERS);
  });
});
