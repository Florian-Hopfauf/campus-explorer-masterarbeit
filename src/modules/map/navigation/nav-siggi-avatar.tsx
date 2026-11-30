import { useState, useSyncExternalStore } from 'react';

import { SiggiAvatar } from '@/modules/siggi/appearance/siggi-avatar';

// Fed per camera frame; only the walking Siggi subscribes, so map rotation
// re-renders him alone. Rounded to whole degrees.
export function createMapBearingStore() {
  let bearing = 0;
  const listeners = new Set<() => void>();
  return {
    set(next: number) {
      const rounded = Math.round(next);
      if (rounded === bearing) return;
      bearing = rounded;
      listeners.forEach((l) => l());
    },
    get: () => bearing,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
export type MapBearingStore = ReturnType<typeof createMapBearingStore>;

export function useMapBearingStore() {
  return useState(createMapBearingStore)[0];
}

// Faces `heading` (world degrees), so the model turns by the heading relative
// to the map bearing. While following, bearing equals heading (the camera
// target, not its lagging animation). Yaw 0 faces the camera, hence PI - angle.
export function NavSiggiAvatar({
  size,
  heading,
  followUser,
  mapBearing,
  walking,
}: {
  size: number;
  heading: number;
  followUser: boolean;
  mapBearing: MapBearingStore;
  walking: boolean;
}) {
  const liveBearing = useSyncExternalStore(mapBearing.subscribe, mapBearing.get);
  const relative = heading - (followUser ? heading : liveBearing);
  return <SiggiAvatar size={size} walking={walking} yaw={Math.PI - (relative * Math.PI) / 180} />;
}
