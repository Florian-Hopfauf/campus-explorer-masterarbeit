// Invisible observer that logs app changes to the field-test log.
import * as Device from 'expo-device';
import * as Location from 'expo-location';
import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { challenges } from '@/data/challenges';
import { useChallengeStore } from '@/modules/challenges/challenge-store';
import { useProfile } from '@/modules/profile/profile-store';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';

import { DEV_BUILD } from '@/constants/dev-build';
import { FIELD_LOG_ENABLED, fieldLog, setFieldLogContext, startFieldLog } from './field-log';
import { diffRecord } from './field-log-format';

const round = (value: number | null | undefined, digits: number) =>
  typeof value === 'number' ? Number(value.toFixed(digits)) : null;

export function FieldLogObserver() {
  if (!FIELD_LOG_ENABLED) return null;
  return <Observer />;
}

function Observer() {
  const pathname = usePathname();
  const rallye = useRallyeStore();
  const challengeStore = useChallengeStore();
  const { points, isHydrated: profileHydrated } = useProfile();

  useEffect(() => {
    startFieldLog({
      device: `${Device.manufacturer ?? ''} ${Device.modelName ?? ''}`.trim(),
      os: `${Device.osName ?? ''} ${Device.osVersion ?? ''}`.trim(),
      dev: DEV_BUILD,
    });
  }, []);

  useEffect(() => {
    fieldLog('route', { pathname });
    setFieldLogContext({ pathname });
  }, [pathname]);

  // Raw GPS as a reference track, independent of the app's own location logic.
  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    let lastPermission: string | null = null;
    let starting = false;

    const ensureWatch = async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== lastPermission) {
          fieldLog('permission.location', { status });
          lastPermission = status;
        }
        if (status !== 'granted' || subscription || starting || cancelled) return;
        starting = true;
        const s = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 0 },
          (loc) => {
            const fix = {
              lat: round(loc.coords.latitude, 6),
              lng: round(loc.coords.longitude, 6),
              acc: round(loc.coords.accuracy, 1),
              speed: round(loc.coords.speed, 2),
              heading: round(loc.coords.heading, 0),
              alt: round(loc.coords.altitude, 0),
              mocked: loc.mocked ?? false,
              fixAgeMs: Date.now() - loc.timestamp,
            };
            fieldLog('gps', fix);
            setFieldLogContext({ lastFix: { ...fix, at: new Date(loc.timestamp).toISOString() } });
          }
        );
        if (cancelled) s.remove();
        else subscription = s;
      } catch (error) {
        fieldLog('gps.error', { msg: String(error) });
      } finally {
        starting = false;
      }
    };

    void ensureWatch();
    const appState = AppState.addEventListener('change', (state) => {
      fieldLog('app.state', { state });
      setFieldLogContext({ appState: state });
      if (state === 'active') void ensureWatch();
    });
    // Permission may be granted later (first-start dialog): re-check a few times.
    const retry = setInterval(() => void ensureWatch(), 10000);

    return () => {
      cancelled = true;
      clearInterval(retry);
      appState.remove();
      subscription?.remove();
    };
  }, []);

  const rallyeKey = JSON.stringify({
    active: rallye.activeRallyeId,
    group: rallye.isGroupMode,
    member: rallye.currentMemberIndex,
    completed: rallye.completedRallyes,
    completedGroup: rallye.completedGroupRallyes,
  });
  useEffect(() => {
    if (!rallye.isHydrated) return;
    const state = JSON.parse(rallyeKey) as Record<string, unknown>;
    fieldLog('rallye.state', state);
    setFieldLogContext({ activeRallyeId: state.active });
  }, [rallyeKey, rallye.isHydrated]);

  // Challenge statuses: log only what changed.
  const statusMap: Record<string, string> = {};
  for (const challenge of challenges) {
    statusMap[challenge.id] = challengeStore.statusFor(challenge.id);
  }
  const statusKey = JSON.stringify(statusMap);
  const prevStatuses = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    if (!challengeStore.isHydrated) return;
    const next = JSON.parse(statusKey) as Record<string, string>;
    if (prevStatuses.current === null) {
      const notAvailable = Object.entries(next).filter(([, s]) => s !== 'available');
      fieldLog('challenge.initial', Object.fromEntries(notAvailable));
    } else {
      for (const change of diffRecord(prevStatuses.current, next)) {
        fieldLog('challenge.status', change);
      }
    }
    prevStatuses.current = next;
    setFieldLogContext({
      activeChallenges: Object.keys(next).filter((id) => next[id] === 'active'),
    });
  }, [statusKey, challengeStore.isHydrated]);

  useEffect(() => {
    if (!profileHydrated) return;
    fieldLog('points', { points });
    setFieldLogContext({ points });
  }, [points, profileHydrated]);

  return null;
}
