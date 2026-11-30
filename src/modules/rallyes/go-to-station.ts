import { useRouter } from 'expo-router';
import type { TFunction } from 'i18next';

import { campusPois, type Poi } from '@/data/campus-pois';
import type { Challenge } from '@/data/challenges';
import { siggiFigures } from '@/data/siggi-figures';
import { useFigureStore } from '@/modules/siggi/figure-store';
import { collectTargetFigure } from '@/modules/siggi/figures';

// Where a station leads: its place, the figure to catch, or nowhere (placeless quiz).
export type StationTarget =
  | { kind: 'poi'; id: string }
  | { kind: 'figure'; id: string }
  | { kind: 'placeless' };

// Undefined when every figure of a collect step is already caught.
export function stationTarget(
  challenge: Challenge,
  collectedFigureIds: readonly string[]
): StationTarget | undefined {
  if (challenge.poiId) {
    return { kind: 'poi', id: challenge.poiId };
  }
  if (challenge.type === 'collect-figures') {
    // No single place: the nearest not-yet-collected figure's fuzzy zone.
    const figure = collectTargetFigure(challenge, collectedFigureIds);
    return figure ? { kind: 'figure', id: figure.id } : undefined;
  }
  return { kind: 'placeless' };
}

// A figure is routed to its zoneCenter, not its exact spot, so the route doesn't
// reveal it; the zoneCenter lies within sighting range (SIGGI_NEARBY_RANGE_M).
export function stationPoi(
  target: StationTarget,
  lang: 'de' | 'en',
  t: TFunction
): Poi | undefined {
  if (target.kind === 'poi') {
    return campusPois.find((p) => p.id === target.id);
  }
  if (target.kind === 'figure') {
    const figure = siggiFigures.find((f) => f.id === target.id);
    return figure
      ? {
          id: figure.id,
          name: figure.name[lang],
          category: 'landmark',
          coordinate: figure.zoneCenter,
          description: {
            de: t('map.figureZoneDescription', { lng: 'de' }),
            en: t('map.figureZoneDescription', { lng: 'en' }),
          },
        }
      : undefined;
  }
  return undefined;
}

// A placeless station calls `onPlaceless`, or opens the tours tab.
export function useGoToRallyeStation(onPlaceless?: (challengeId: string) => void) {
  const router = useRouter();
  const { collectedFigureIds } = useFigureStore();
  return (challenge: Challenge) => {
    const target = stationTarget(challenge, collectedFigureIds);
    // navTs re-runs the map's focus effect even for an identical target.
    const navTs = String(Date.now());
    if (target?.kind === 'poi') {
      router.navigate({ pathname: '/', params: { focusPoiId: target.id, routeTo: 'true', navTs } });
    } else if (target?.kind === 'figure') {
      router.navigate({ pathname: '/', params: { focusFigureId: target.id, routeTo: 'true', navTs } });
    } else if (target?.kind === 'placeless') {
      if (onPlaceless) {
        onPlaceless(challenge.id);
      } else {
        router.navigate('/tours');
      }
    }
  };
}
