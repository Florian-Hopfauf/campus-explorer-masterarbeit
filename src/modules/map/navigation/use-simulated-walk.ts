import { useEffect, useRef } from 'react';

import type { LngLat } from '../directions';
import { interpolateAlongPath, pathLength, WALKING_SPEED_MPS } from './route-steps';

// Demo aid: walks the position along the route (e.g. in the emulator). The
// caller pauses the real GPS watch meanwhile.
export const SIM_BASE_SPEED_MPS = WALKING_SPEED_MPS;
const TICK_MS = 200;

export function useSimulatedWalk({
  path,
  enabled,
  speedMps = SIM_BASE_SPEED_MPS,
  onPosition,
}: {
  path: LngLat[];
  enabled: boolean;
  speedMps?: number;
  onPosition: (position: LngLat, heading: number) => void;
}) {
  const onPositionRef = useRef(onPosition);
  useEffect(() => {
    onPositionRef.current = onPosition;
  }, [onPosition]);

  // A ref so speed changes and pause/resume keep the progress; only a new
  // path starts over.
  const travelledRef = useRef(0);
  useEffect(() => {
    travelledRef.current = 0;
  }, [path]);

  useEffect(() => {
    if (!enabled || path.length < 2) {
      return;
    }
    const total = pathLength(path);
    // Emit immediately so the camera snaps to the route.
    const start = interpolateAlongPath(path, travelledRef.current);
    onPositionRef.current(start.position, start.heading);

    const timer = setInterval(() => {
      travelledRef.current = Math.min(
        total,
        travelledRef.current + (speedMps * TICK_MS) / 1000
      );
      const { position, heading } = interpolateAlongPath(path, travelledRef.current);
      onPositionRef.current(position, heading);
      if (travelledRef.current >= total) {
        clearInterval(timer);
      }
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [enabled, path, speedMps]);
}
