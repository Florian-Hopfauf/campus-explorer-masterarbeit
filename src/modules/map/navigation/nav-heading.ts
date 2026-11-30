// Which heading drives the navigation camera and the walker marker.

import { normalizeAngle } from '@/modules/ar/projection';

export type NavHeadingSource = 'sim' | 'compass' | 'gps' | 'route';

// Below this change the camera holds still, so compass jitter doesn't show.
export const NAV_CAMERA_HEADING_STEP_DEG = 4;

// Priority: sim, compass, GPS course, route ahead, then north.
export function selectNavHeading(input: {
  simulate: boolean;
  compass: number | null;
  course: number | null;
  routeBearing: number | null;
}): { heading: number; source: NavHeadingSource } {
  if (input.simulate) {
    return { heading: input.course ?? input.routeBearing ?? 0, source: 'sim' };
  }
  if (input.compass !== null) {
    return { heading: input.compass, source: 'compass' };
  }
  if (input.course !== null) {
    return { heading: input.course, source: 'gps' };
  }
  return { heading: input.routeBearing ?? 0, source: 'route' };
}

// Measured across north: 359° to 1° counts as 2°.
export function stabilizeCameraHeading(
  applied: number | null,
  next: number,
  stepDeg = NAV_CAMERA_HEADING_STEP_DEG
): number {
  if (applied === null || Math.abs(normalizeAngle(next - applied)) >= stepDeg) {
    return next;
  }
  return applied;
}
