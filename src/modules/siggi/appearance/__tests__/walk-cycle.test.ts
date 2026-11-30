import { IDLE_POSE, WALK_CYCLE_SECONDS, walkPose } from '../walk-cycle';

describe('walkPose', () => {
  it('swings the legs in opposite directions', () => {
    const pose = walkPose(WALK_CYCLE_SECONDS * 0.25); // peak of the swing
    expect(pose.legL).toBeGreaterThan(0);
    expect(pose.legR).toBeCloseTo(-pose.legL);
  });

  it('swings each arm against the leg on the same side', () => {
    const pose = walkPose(WALK_CYCLE_SECONDS * 0.25);
    expect(Math.sign(pose.armL)).toBe(-Math.sign(pose.legL));
    expect(Math.sign(pose.armR)).toBe(-Math.sign(pose.legR));
  });

  it('repeats every WALK_CYCLE_SECONDS', () => {
    const pose = walkPose(0.13);
    const later = walkPose(0.13 + WALK_CYCLE_SECONDS * 3);
    expect(later.legL).toBeCloseTo(pose.legL);
    expect(later.bob).toBeCloseTo(pose.bob);
  });

  it('bobs upward only, peaking when the legs pass under the body', () => {
    // Sampled across a full stride: never sinks below the ground pose.
    for (let i = 0; i <= 20; i += 1) {
      expect(walkPose((WALK_CYCLE_SECONDS * i) / 20).bob).toBeGreaterThanOrEqual(0);
    }
    // Legs neutral (t = 0) is the high point, full extension the low point.
    expect(walkPose(0).bob).toBeGreaterThan(walkPose(WALK_CYCLE_SECONDS * 0.25).bob);
  });

  it('keeps every joint angle within a cartoon range', () => {
    for (let i = 0; i <= 20; i += 1) {
      const pose = walkPose((WALK_CYCLE_SECONDS * i) / 20);
      for (const angle of [pose.legL, pose.legR, pose.armL, pose.armR, pose.tail]) {
        expect(Math.abs(angle)).toBeLessThan(Math.PI / 4);
      }
    }
  });

  it('has a neutral idle pose', () => {
    expect(IDLE_POSE).toEqual({ legL: 0, legR: 0, armL: 0, armR: 0, tail: 0, bob: 0 });
  });
});
