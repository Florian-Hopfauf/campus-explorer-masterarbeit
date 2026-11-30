import type Mapbox from '@rnmapbox/maps';
import * as Location from 'expo-location';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';

import { DEV_FIXED_LOCATION } from '../dev-location';
import {
  fetchWalkingRoute,
  type DirectionsLanguage,
  type LngLat,
  type WalkingRoute,
} from '../directions';
import { campusShortcuts } from '@/data/campus-shortcuts';
import { useCompassHeading } from '@/modules/ar/use-compass-heading';
import { fieldLog, setFieldLogContext } from '@/modules/fieldlog/field-log';

import { selectNavHeading } from './nav-heading';
import { computeProgress, routeLookaheadBearing, snapToRoute } from './route-steps';
import { useNavigationCamera } from './use-navigation-camera';
import { SIM_BASE_SPEED_MPS, useSimulatedWalk } from './use-simulated-walk';

// Off-route this long before rerouting, so a GPS wobble doesn't hit the network.
const REROUTE_DELAY_MS = 5000;

// Shortcuts Mapbox doesn't route over; walking them isn't off-route.
const SHORTCUT_PATHS = campusShortcuts.map((s) => s.coordinates);

const SIM_SPEED_MULTIPLIERS = [1, 2, 4, 8, 14];

// Each compass update re-renders the map screen; the camera only turns from 4°.
const NAV_COMPASS_MIN_CHANGE_DEG = 3;

type PermissionState = 'requesting' | 'granted' | 'denied';

// The caller owns userLocation (also the route-preview origin) and passes it in.
export function useTurnByTurn({
  cameraRef,
  permission,
  userLocation,
  setUserLocation,
  language,
  onExit,
}: {
  cameraRef: RefObject<Mapbox.Camera | null>;
  permission: PermissionState;
  userLocation: LngLat | null;
  setUserLocation: (position: LngLat) => void;
  language: DirectionsLanguage;
  onExit?: () => void;
}) {
  const [navRoute, setNavRoute] = useState<WalkingRoute | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [navHeading, setNavHeading] = useState<number | null>(null);
  const [simulate, setSimulate] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState(SIM_SPEED_MULTIPLIERS[0]);
  // A map gesture turns following off (else setCamera overwrites the pan);
  // the re-center button turns it back on.
  const [followUser, setFollowUser] = useState(true);
  const [rerouting, setRerouting] = useState(false);
  const offRouteSince = useRef<number | null>(null);
  const reroutingRef = useRef(false);
  // Bumped by start/exit so a late reroute response can't revive an ended navigation.
  const navGeneration = useRef(0);
  // Reroutes target the POI itself, not the snapped arrive point.
  const destinationRef = useRef<LngLat | null>(null);

  const navigating = navRoute !== null;

  const progress =
    navigating && userLocation && navRoute
      ? computeProgress(userLocation, navRoute, stepIndex, {
          destination: destinationRef.current ?? undefined,
          extraPaths: SHORTCUT_PATHS,
        })
      : null;

  // Drawing only; logic uses the raw position. Memoized because the camera
  // hook compares positions by reference.
  const navCoordinates = navRoute?.coordinates;
  const displayPosition = useMemo(
    () =>
      userLocation && navCoordinates && !progress?.arrived
        ? snapToRoute(userLocation, [navCoordinates, ...SHORTCUT_PATHS])
        : userLocation,
    [userLocation, navCoordinates, progress?.arrived]
  );

  // Compass only during real navigation, never in the sim.
  const {
    heading: compassHeading,
    accuracy: compassAccuracy,
    source: compassSource,
  } = useCompassHeading({
    enabled: navigating && !simulate && permission === 'granted',
    minChangeDeg: NAV_COMPASS_MIN_CHANGE_DEG,
  });
  // The camera's last-resort heading.
  const routeBearing =
    userLocation && navRoute ? routeLookaheadBearing(userLocation, navRoute.coordinates) : null;
  const { heading: targetHeading, source: headingSource } = selectNavHeading({
    simulate,
    compass: compassHeading,
    course: navHeading,
    routeBearing,
  });

  const cameraHeading = useNavigationCamera({
    cameraRef,
    position: navigating ? displayPosition : null,
    heading: targetHeading,
    active: navigating && followUser,
  });

  useSimulatedWalk({
    path: navRoute?.coordinates ?? [],
    enabled: navigating && simulate,
    speedMps: SIM_BASE_SPEED_MPS * speedMultiplier,
    onPosition: (pos, heading) => {
      setUserLocation(pos);
      setNavHeading(heading);
    },
  });

  // Field log of state transitions only, so the log stays readable.
  const navLogKey = JSON.stringify({
    navigating,
    simulate,
    speed: speedMultiplier,
    step: progress?.activeStepIndex ?? null,
    offRoute: progress?.offRoute ?? null,
    arrived: progress?.arrived ?? null,
    rerouting,
    routeM: navRoute ? Math.round(navRoute.distanceMeters) : null,
    dest: destinationRef.current,
    headingSource,
    compass: compassSource,
    compassInvalid: compassAccuracy === null ? null : compassAccuracy === 0,
  });
  useEffect(() => {
    fieldLog('nav', {
      ...(JSON.parse(navLogKey) as Record<string, unknown>),
      remainingM: progress ? Math.round(progress.remainingMeters) : null,
    });
    setFieldLogContext({ navigating });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navLogKey]);

  useEffect(() => {
    if (progress && progress.activeStepIndex !== stepIndex) {
      setStepIndex(progress.activeStepIndex);
    }
  }, [progress?.activeStepIndex, stepIndex, progress]);

  // Real GPS only: not in the sim or with a pinned dev position.
  useEffect(() => {
    if (!navigating || simulate || permission !== 'granted' || DEV_FIXED_LOCATION) {
      return;
    }
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      try {
        const s = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 },
          (loc) => {
            setUserLocation([loc.coords.longitude, loc.coords.latitude]);
            if (typeof loc.coords.heading === 'number' && loc.coords.heading >= 0) {
              setNavHeading(loc.coords.heading);
            }
          }
        );
        if (cancelled) {
          s.remove();
        } else {
          sub = s;
        }
      } catch {
        // Keep the last known position; guidance still renders.
      }
    })();
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [navigating, simulate, permission, setUserLocation]);

  // Debounced reroute. On failure the off-route timer restarts, so offline it
  // doesn't retry on every GPS tick.
  useEffect(() => {
    if (!navigating || simulate || !navRoute || !userLocation || !progress) {
      offRouteSince.current = null;
      return;
    }
    if (!progress.offRoute) {
      offRouteSince.current = null;
      return;
    }
    if (offRouteSince.current === null) {
      offRouteSince.current = Date.now();
      return;
    }
    if (reroutingRef.current || Date.now() - offRouteSince.current < REROUTE_DELAY_MS) {
      return;
    }
    const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
    const destination =
      destinationRef.current ?? navRoute.steps?.[navRoute.steps.length - 1]?.maneuverPoint;
    if (!token || !destination) {
      return;
    }
    reroutingRef.current = true;
    setRerouting(true);
    const origin = userLocation;
    const generation = navGeneration.current;
    (async () => {
      let fresh: WalkingRoute | null = null;
      try {
        fresh = await fetchWalkingRoute(origin, destination, token, language);
      } catch {
        // Keep the existing route; the "back to route" hint remains.
      }
      if (generation !== navGeneration.current) {
        // Exited or restarted meanwhile; that reset cleared the flags.
        return;
      }
      if (fresh?.steps?.length) {
        setNavRoute(fresh);
        setStepIndex(0);
        offRouteSince.current = null;
      } else {
        offRouteSince.current = Date.now();
      }
      reroutingRef.current = false;
      setRerouting(false);
    })();
  }, [navigating, simulate, progress?.offRoute, userLocation, navRoute, progress, language]);

  function startNavigation(route: WalkingRoute, destination?: LngLat) {
    navGeneration.current += 1;
    destinationRef.current = destination ?? null;
    setNavRoute(route);
    setStepIndex(0);
    setNavHeading(null);
    setSimulate(false);
    setFollowUser(true);
    setRerouting(false);
    reroutingRef.current = false;
    offRouteSince.current = null;
  }

  function exitNavigation() {
    navGeneration.current += 1;
    destinationRef.current = null;
    setNavRoute(null);
    setSimulate(false);
    // Don't let a leftover `false` poison the next navigation.
    setFollowUser(true);
    setStepIndex(0);
    setNavHeading(null);
    setRerouting(false);
    reroutingRef.current = false;
    offRouteSince.current = null;
    onExit?.();
  }

  return {
    navigating,
    navRoute,
    progress,
    displayPosition,
    cameraHeading,
    headingSource,
    rerouting,
    simulate,
    toggleSimulate: () => setSimulate((s) => !s),
    // Deliberately kept across navigations, unlike `simulate`.
    speedMultiplier,
    cycleSpeed: () =>
      setSpeedMultiplier((current) => {
        const next = SIM_SPEED_MULTIPLIERS.indexOf(current) + 1;
        return SIM_SPEED_MULTIPLIERS[next % SIM_SPEED_MULTIPLIERS.length];
      }),
    followUser,
    setFollowUser,
    startNavigation,
    exitNavigation,
  };
}
