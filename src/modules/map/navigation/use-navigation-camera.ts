import type Mapbox from '@rnmapbox/maps';
import { useEffect, useRef, type RefObject } from 'react';

import type { LngLat } from '../directions';
import { stabilizeCameraHeading } from './nav-heading';

// Chase camera. Steeper pitch or closer zoom hides the street ahead. The
// caller resets pitch/zoom on exit.
export const NAV_PITCH = 50;
export const NAV_ZOOM = 18.5;

// A compass-only turn animates shorter so the map keeps up with the phone.
export const NAV_CAMERA_ROTATE_MS = 300;
const NAV_CAMERA_MOVE_MS = 600;

// Returns the heading last handed to the camera (its target, not the lagging
// animated state). easeTo rotates the shortest way across north.
export function useNavigationCamera({
  cameraRef,
  position,
  heading,
  active,
}: {
  cameraRef: RefObject<Mapbox.Camera | null>;
  position: LngLat | null;
  heading: number;
  active: boolean;
}): number {
  const appliedHeading = useRef<number | null>(null);
  const appliedPosition = useRef<LngLat | null>(null);
  const target = stabilizeCameraHeading(appliedHeading.current, heading);

  useEffect(() => {
    if (!active || !position) {
      // The next activation then counts as a move and re-centers fully.
      appliedHeading.current = null;
      appliedPosition.current = null;
      return;
    }
    const moved = position !== appliedPosition.current;
    cameraRef.current?.setCamera({
      centerCoordinate: position,
      zoomLevel: NAV_ZOOM,
      pitch: NAV_PITCH,
      heading: target,
      animationDuration: moved ? NAV_CAMERA_MOVE_MS : NAV_CAMERA_ROTATE_MS,
    });
    appliedHeading.current = target;
    appliedPosition.current = position;
  }, [active, position, target, cameraRef]);

  return target;
}
