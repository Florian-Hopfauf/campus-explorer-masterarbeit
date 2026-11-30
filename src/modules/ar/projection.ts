// Angle math for the AR view. All angles in degrees.

/** Map any angle into [-180, 180). */
export function normalizeAngle(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/** Angular offset of a target bearing from the view direction, in [-180, 180). */
export function relativeBearing(headingDeg: number, bearingDeg: number): number {
  return normalizeAngle(bearingDeg - headingDeg);
}

// Generous on purpose; the show/hide gap is hysteresis against compass jitter.
export const FIGURE_SHOW_DEG = 50;
export const FIGURE_HIDE_DEG = 70;

/** Is a figure at `bearingDeg` in sight? `wasInSight` widens the window. */
export function figureInSight(headingDeg: number, bearingDeg: number, wasInSight: boolean): boolean {
  const off = Math.abs(relativeBearing(headingDeg, bearingDeg));
  return off <= (wasInSight ? FIGURE_HIDE_DEG : FIGURE_SHOW_DEG);
}

/** Exponential smoothing across the 360° wrap (350° → 10° is +20°). Returns [0, 360). */
export function smoothHeading(prevDeg: number | null, nextDeg: number, alpha = 0.3): number {
  if (prevDeg === null) {
    return ((nextDeg % 360) + 360) % 360;
  }
  const stepped = prevDeg + alpha * normalizeAngle(nextDeg - prevDeg);
  return ((stepped % 360) + 360) % 360;
}
