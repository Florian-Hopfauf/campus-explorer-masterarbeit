import * as Location from 'expo-location';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { AppState } from 'react-native';

import { DEV_FIXED_LOCATION } from './dev-location';
import type { LngLat } from './directions';

export type PermissionState = 'requesting' | 'granted' | 'denied';

// Near a pending check-in (`precise`) every ~5 m, so the 25 m radius isn't
// overshot between fixes.
const WATCH_DISTANCE_INTERVAL_M = 10;
const PRECISE_WATCH_DISTANCE_INTERVAL_M = 5;

function toPermissionState(status: Location.PermissionStatus): PermissionState {
  return status === Location.PermissionStatus.GRANTED ? 'granted' : 'denied';
}

// Asks only once focused (tabs mount eagerly, so a mount-time request would pop
// the dialog at launch). Re-checks on focus and app resume so a permission
// granted in system settings applies without a restart.
export function useLocationPermission(focused: boolean): PermissionState {
  const [permission, setPermission] = useState<PermissionState>('requesting');
  const requested = useRef(false);
  const requestDone = useRef(false);

  useEffect(() => {
    if (!focused) {
      return;
    }

    async function recheck() {
      if (!requestDone.current) {
        return;
      }
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        setPermission(toPermissionState(status));
      } catch {
        // Keep the last known state.
      }
    }

    if (!requested.current) {
      requested.current = true;
      (async () => {
        let next: PermissionState = 'denied';
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          next = toPermissionState(status);
        } catch {
          // Treated as denied; the banner explains.
        }
        requestDone.current = true;
        setPermission(next);
      })();
    } else {
      recheck();
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        recheck();
      }
    });
    return () => subscription.remove();
  }, [focused]);

  return permission;
}

// Seeds from the last known fix, then watches. `precise`: a balanced fix can
// be ~100 m off, too coarse to prove the 25 m check-in radius.
export function useLocationWatch({
  active,
  precise = false,
  setUserLocation,
}: {
  active: boolean;
  precise?: boolean;
  setUserLocation: Dispatch<SetStateAction<LngLat | null>>;
}) {
  useEffect(() => {
    if (!active) {
      return;
    }
    if (DEV_FIXED_LOCATION) {
      setUserLocation(DEV_FIXED_LOCATION);
      return;
    }
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const last = await Location.getLastKnownPositionAsync();
        if (!cancelled && last) {
          const seed: LngLat = [last.coords.longitude, last.coords.latitude];
          // Never overwrite a fix we already have.
          setUserLocation((prev) => prev ?? seed);
        }
      } catch {
        // No cached fix; the watch below delivers the first one.
      }
      if (cancelled) {
        return;
      }
      try {
        const s = await Location.watchPositionAsync(
          {
            accuracy: precise ? Location.Accuracy.High : Location.Accuracy.Balanced,
            distanceInterval: precise
              ? PRECISE_WATCH_DISTANCE_INTERVAL_M
              : WATCH_DISTANCE_INTERVAL_M,
          },
          (loc) => setUserLocation([loc.coords.longitude, loc.coords.latitude])
        );
        if (cancelled) {
          s.remove();
        } else {
          subscription = s;
        }
      } catch {
        // Keeps the last position (or null).
      }
    })();
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [active, precise, setUserLocation]);
}
