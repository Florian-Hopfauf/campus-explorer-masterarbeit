// Screen geometry shared by the live overlay and the compose step.

export type BoxSize = { width: number; height: number };
export type BoxPosition = { left: number; top: number };

const WIDTH_FRACTION = 0.45;
const MAX_WIDTH = 220;
// Same aspect as SiggiAvatar's default heightMultiplier.
const ASPECT = 1.3;
// Right of center at shoulder height, next to a typical face.
const START_LEFT_FRACTION = 0.55;
const START_TOP_FRACTION = 0.2;

// Pinch range, relative to the base box.
export const SELFIE_SCALE_DEFAULT = 1.75;
export const SELFIE_SCALE_MIN = 0.75;
export const SELFIE_SCALE_MAX = 3;

// Tighter than the default fov 50 so Siggi fills the box; tighter still cuts off his feet.
export const SELFIE_CAMERA_FOV = 30;

export function clampSelfieScale(scale: number): number {
  return Math.min(Math.max(scale, SELFIE_SCALE_MIN), SELFIE_SCALE_MAX);
}

export function selfieSiggiSize(screen: BoxSize, scale = 1): BoxSize {
  const width = Math.round(Math.min(screen.width * WIDTH_FRACTION, MAX_WIDTH) * scale);
  return { width, height: Math.round(width * ASPECT) };
}

export function resizeAroundCenter(p: BoxPosition, from: BoxSize, to: BoxSize): BoxPosition {
  return {
    left: Math.round(p.left + (from.width - to.width) / 2),
    top: Math.round(p.top + (from.height - to.height) / 2),
  };
}

// A box larger than the screen may slide until its edge meets the screen edge.
function clampAxis(value: number, screen: number, box: number): number {
  const lo = Math.min(0, screen - box);
  const hi = Math.max(0, screen - box);
  return Math.min(Math.max(value, lo), hi);
}

export function clampSelfieSiggiPosition(
  p: BoxPosition,
  screen: BoxSize,
  box: BoxSize
): BoxPosition {
  return {
    left: clampAxis(p.left, screen.width, box.width),
    top: clampAxis(p.top, screen.height, box.height),
  };
}

export function initialSelfieSiggiPosition(screen: BoxSize, box: BoxSize): BoxPosition {
  return clampSelfieSiggiPosition(
    {
      left: Math.round(screen.width * START_LEFT_FRACTION),
      top: Math.round(screen.height * START_TOP_FRACTION),
    },
    screen,
    box
  );
}
