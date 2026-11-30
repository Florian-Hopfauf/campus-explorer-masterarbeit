import { selectNavHeading, stabilizeCameraHeading } from '@/modules/map/navigation/nav-heading';

describe('selectNavHeading', () => {
  it.each([
    [{ simulate: true, compass: 90, course: 10, routeBearing: 20 }, 10, 'sim'],
    [{ simulate: true, compass: 90, course: null, routeBearing: 20 }, 20, 'sim'],
    [{ simulate: false, compass: 90, course: 10, routeBearing: 20 }, 90, 'compass'],
    [{ simulate: false, compass: null, course: 10, routeBearing: 20 }, 10, 'gps'],
    [{ simulate: false, compass: null, course: null, routeBearing: 20 }, 20, 'route'],
    [{ simulate: false, compass: null, course: null, routeBearing: null }, 0, 'route'],
  ])('selectNavHeading %#', (input, heading, source) => {
    expect(selectNavHeading(input)).toEqual({ heading, source });
  });
});

describe('stabilizeCameraHeading', () => {
  it('holds small changes and follows large ones', () => {
    expect(stabilizeCameraHeading(null, 50)).toBe(50);
    expect(stabilizeCameraHeading(50, 53)).toBe(50);
    expect(stabilizeCameraHeading(50, 54)).toBe(54);
  });

  it('measures across north', () => {
    expect(stabilizeCameraHeading(359, 1)).toBe(359); // 2°, held
    expect(stabilizeCameraHeading(358, 3)).toBe(3); // 5°, follows
  });
});
