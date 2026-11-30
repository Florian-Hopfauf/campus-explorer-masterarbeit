// The GLB has no skeleton or animations, so this is a sine cycle over its
// separate limb groups.

/** Seconds per full stride (left step + right step). */
export const WALK_CYCLE_SECONDS = 0.9;

// Radians; the bob is in model units (model is ~2.2 units tall).
const LEG_SWING = 0.45;
const ARM_SWING = 0.3;
const TAIL_SWAY = 0.25;
const BOB_HEIGHT = 0.05;

export type WalkPose = {
  /** Rotation around X, radians. */
  legL: number;
  legR: number;
  armL: number;
  armR: number;
  /** Rotation around Y, radians. */
  tail: number;
  /** Model units, always >= 0. */
  bob: number;
};

/** `t` in seconds since the cycle started. */
export function walkPose(t: number): WalkPose {
  const phase = (2 * Math.PI * t) / WALK_CYCLE_SECONDS;
  const swing = Math.sin(phase);
  return {
    legL: LEG_SWING * swing,
    legR: -LEG_SWING * swing,
    // Arms counter the same-side leg, otherwise it reads as hopping.
    armL: -ARM_SWING * swing,
    armR: ARM_SWING * swing,
    tail: TAIL_SWAY * swing,
    // Two bounces per stride, highest when a leg passes underneath.
    bob: BOB_HEIGHT * Math.abs(Math.cos(phase)),
  };
}

export const IDLE_POSE: WalkPose = { legL: 0, legR: 0, armL: 0, armR: 0, tail: 0, bob: 0 };
