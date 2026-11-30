import { CelebrationCard } from '@/components/game/celebration-card';
import { GOAL_FLAG_ANCHOR, GoalFlag } from '@/components/game/goal-flag';
import { PointsBurst } from '@/components/game/points-burst';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Depth, Palette, Radii, Spacing } from '@/constants/theme';
import { campusPois, poiEntrance, type Poi } from '@/data/campus-pois';
import { campusShortcuts } from '@/data/campus-shortcuts';
import {
  challenges,
  type Challenge,
  type CollectFiguresChallenge,
  type FindPlaceChallenge,
  type KnowledgeChallenge,
} from '@/data/challenges';
import { rallyes } from '@/data/rallyes';
import { siggiFigures, type SiggiFigure } from '@/data/siggi-figures';
import { ArView } from '@/modules/ar/ar-view';
import { usePhotoStore } from '@/modules/ar/photo-store';
import { nearestPoiId } from '@/modules/ar/photos';
import {
  pendingPlaceProofPoiIds,
  poiHasOpenChallenge,
  shouldUsePreciseLocation,
} from '@/modules/challenges/availability';
import { useChallengeStore } from '@/modules/challenges/challenge-store';
import { openKnowledgeChallengeForPoi } from '@/modules/challenges/poi-quiz';
import { photoCamera, photoChallengesProvedAt } from '@/modules/challenges/photo-proof';
import { distanceMeters, isWithinCheckInRange } from '@/modules/challenges/proximity';
import { pointsWithTimerBonus } from '@/modules/challenges/timer';
import { useProfile } from '@/modules/profile/profile-store';
import { stationPoi, stationTarget, useGoToRallyeStation } from '@/modules/rallyes/go-to-station';
import { collectStepToCatchUp, nextStationAfter } from '@/modules/rallyes/rallye-progress';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';
import { useFigureStore } from '@/modules/siggi/figure-store';
import { figureCatchAward, nearbyFigures } from '@/modules/siggi/figures';
import { siggiTask } from '@/modules/siggi/siggi-task';
import { useAppLanguage } from '@/i18n/use-app-language';
import { Ionicons } from '@expo/vector-icons';
import Mapbox from '@rnmapbox/maps';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { DEV_FIXED_LOCATION } from './dev-location';
import { fetchWalkingRoute, formatDistance, type LngLat } from './directions';
import { NavSiggiAvatar, useMapBearingStore } from './navigation/nav-siggi-avatar';
import { NavigationView } from './navigation/navigation-view';
import { trimPathToRemaining } from './navigation/route-steps';
import { useTurnByTurn } from './navigation/use-turn-by-turn';
import { PoiDetailCard, type CheckInSlot, type NextStationSlot } from './poi-detail-card';
import { POI_CATEGORY_COLOR, POI_CATEGORY_ICON } from './poi-presentation';
import { RouteSummaryCard, type RouteState } from './route-summary-card';
import { useLocationPermission, useLocationWatch } from './use-location';

Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? null);
Mapbox.setTelemetryEnabled(false);

// Campus Unteres Schloss, University of Siegen.
const CAMPUS_CENTER: [number, number] = [8.02214, 50.87425]; // [lng, lat]
const DEFAULT_ZOOM = 15.5;
const POI_FOCUS_ZOOM = 17;

// While navigating the button has to clear the ETA bar.
const MY_LOCATION_BOTTOM = Spacing.four;
const MY_LOCATION_BOTTOM_NAVIGATING = Spacing.six + 100;

// SiggiAvatar's box is 1.3x its width; the feet land at roughly this fraction
// of the box height, so the marker is anchored there.
const NAV_SIGGI_SIZE = 195;
const NAV_SIGGI_FEET_FRACTION = 0.79;
const NAV_PUCK_RING_SIZE = 28;

export type MapStyleOption = 'standard' | 'playful' | 'satellite';

// "playful" is a custom Mapbox Studio style whose URL comes from env, falling
// back to standard. The built-ins use the v3 Standard family so the
// StyleImport override below (hide Mapbox POI labels) applies to all three.
const MAP_STYLE_URLS: Record<MapStyleOption, string> = {
  standard: 'mapbox://styles/mapbox/standard',
  playful: process.env.EXPO_PUBLIC_MAPBOX_PLAYFUL_STYLE_URL ?? 'mapbox://styles/mapbox/standard',
  satellite: 'mapbox://styles/mapbox/standard-satellite',
};

// `nonce` changes per request so re-selecting the same POI retriggers the camera.
export type FocusRequest = { poi: Poi; nonce: number; routeTo?: boolean };

// Pulses around the AR button while a Siggi figure is in range.
function SiggiNearbyPulse() {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.out(Easing.ease) }),
      -1,
    );
  }, [progress]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - progress.value),
    transform: [{ scale: 1 + progress.value * 0.6 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.siggiNearbyRing, ringStyle]}
    />
  );
}

// Must live in its own MarkerView, not inside a PointAnnotation: on Android
// PointAnnotation snapshots its children to a bitmap, freezing the animation.
function PulseRing({ color }: { color: string }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.out(Easing.ease) }),
      -1,
    );
  }, [progress]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.8 * (1 - progress.value),
    transform: [{ scale: 1 + progress.value * 0.8 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.pulseRing, { borderColor: color }, ringStyle]}
    />
  );
}

export default function CampusMap({
  focusRequest,
  mapStyle,
  onPoiOpenChange,
  onNavigatingChange,
  onArOpenChange,
}: {
  focusRequest?: FocusRequest | null;
  mapStyle?: MapStyleOption;
  onPoiOpenChange?: (open: boolean) => void;
  onNavigatingChange?: (navigating: boolean) => void;
  onArOpenChange?: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  // Location watch and AR camera/compass run only while the map tab is focused.
  const isFocused = useIsFocused();
  const permission = useLocationPermission(isFocused);
  // The first style load can take seconds and paints a flat color meanwhile.
  const [mapReady, setMapReady] = useState(false);
  const [selectedPoi, setSelectedPoi] = useState<Poi | null>(null);
  const [userLocation, setUserLocation] = useState<LngLat | null>(null);
  const [routeRequested, setRouteRequested] = useState(false);
  const [route, setRoute] = useState<RouteState>(null);
  // AR is a display mode, not a route, so toggling it keeps map state.
  const [arOpen, setArOpen] = useState(false);
  const [arFacing, setArFacing] = useState<'front' | 'back'>('back');
  // 'catch': bare camera showing only the figure.
  const [arMode, setArMode] = useState<'camera' | 'catch'>('camera');
  const openAr = (facing: 'front' | 'back' = 'back', mode: 'camera' | 'catch' = 'camera') => {
    setArFacing(facing);
    setArMode(mode);
    setArOpen(true);
  };
  // Stable, so ArView's onClose-dependent effects don't restart.
  const closeAr = useCallback(() => setArOpen(false), []);
  // The tab bar stays visible over AR; leaving the tab must stop the camera.
  useEffect(() => {
    if (!isFocused) {
      setArOpen(false);
    }
  }, [isFocused]);
  // Kept apart from selectedPoi: selecting another place mid-route must not
  // retarget the arrival card.
  const [navTarget, setNavTarget] = useState<Poi | null>(null);
  // Bumped per request and selection change so stale Directions responses are dropped.
  const routeRequestId = useRef(0);
  const cameraRef = useRef<Mapbox.Camera>(null);
  // Auto-route (routeTo=true) waiting for the user's location.
  const pendingRouteTarget = useRef<Poi | null>(null);
  // Fly-to waiting for the map (and the camera ref) to load.
  const pendingCameraFocus = useRef<Poi | null>(null);
  const {
    statusFor,
    startedAtFor,
    complete,
    accept,
    isHydrated: isChallengesHydrated,
  } = useChallengeStore();
  const { addPoints } = useProfile();
  const {
    activeRallyeId,
    completedRallyes,
    acknowledgedRallyes,
    acknowledgeRallye,
    isChallengeLocked,
    isGroupMode,
    groupMembers,
    currentMemberIndex,
    isHydrated: isRallyeHydrated,
  } = useRallyeStore();
  // Locked later rallye steps are neither offered nor highlighted.
  const challengeGate = { statusFor, isLocked: isChallengeLocked };
  const {
    collectedFigureIds,
    isCollected,
    collect,
    isHydrated: isFiguresHydrated,
  } = useFigureStore();
  const photoStore = usePhotoStore();
  // Guards handleCollectFigure against a same-frame double-tap.
  const collectInFlight = useRef<Set<string>>(new Set());

  // Celebrated here because the final check-in happens on the map. Derived,
  // not state, since the store hydrates asynchronously.
  const unacknowledgedRallye = rallyes.find(
    (r) => completedRallyes.includes(r.id) && !(acknowledgedRallyes ?? []).includes(r.id)
  );

  // Takes a POI rather than reading selectedPoi: the arrival card asks about
  // the navigation target, which can differ from the selection.
  function findPlaceChallengeFor(poi: Poi | null): FindPlaceChallenge | undefined {
    return poi
      ? challenges.find(
          (c): c is FindPlaceChallenge => c.type === 'find-place' && c.poiId === poi.id
        )
      : undefined;
  }

  // Keeps the just-answered quiz mounted for one more beat; otherwise it drops
  // out on the next render and QuizAnswer's success celebration never paints.
  const [justAnsweredQuiz, setJustAnsweredQuiz] = useState<KnowledgeChallenge | null>(null);
  useEffect(() => {
    setJustAnsweredQuiz(null);
  }, [selectedPoi?.id, navTarget?.id]);

  function quizFor(poi: Poi | null): KnowledgeChallenge | undefined {
    return poi
      ? (openKnowledgeChallengeForPoi(
          poi.id,
          // A locked rallye step is skipped like an answered one.
          (id) => statusFor(id) === 'completed' || isChallengeLocked(id)
        ) ??
          (justAnsweredQuiz?.poiId === poi.id ? justAnsweredQuiz : undefined))
      : undefined;
  }

  const [rewardPoints, setRewardPoints] = useState<number | null>(null);

  function handleCheckIn(challenge: FindPlaceChallenge) {
    const totalPoints = pointsWithTimerBonus(
      challenge,
      startedAtFor(challenge.id),
      Date.now()
    );
    complete(challenge.id);
    addPoints(totalPoints);
    setRewardPoints(totalPoints);
    // Checked in from the route preview: drop the route to bring back the POI card.
    if (!navigating) {
      cancelRoute();
    }
  }

  // No setRewardPoints: QuizAnswer fires its own PointsBurst.
  function handleQuizComplete(quiz: KnowledgeChallenge) {
    complete(quiz.id);
    addPoints(quiz.points);
    setJustAnsweredQuiz(quiz);
  }

  // Completes every active photo challenge in range. addPhoto runs first so a
  // failed save awards nothing. Returns the points for the AR view's burst.
  async function handleSavePhoto(uri: string): Promise<number> {
    await photoStore.addPhoto({ tempUri: uri, placePoiId: nearestPoiId(userLocation) });
    const proved = photoChallengesProvedAt(
      userLocation,
      challenges,
      campusPois,
      (id) => statusFor(id) === 'active' && !isChallengeLocked(id)
    );
    let total = 0;
    for (const challenge of proved) {
      complete(challenge.id);
      total += challenge.points;
    }
    if (total > 0) addPoints(total);
    return total;
  }

  // Figures need no accept: the first catch activates the collect challenge
  // (even if declined). Returns the awarded points, 0 if already collected.
  // collectInFlight covers the frame before isCollected() sees the catch.
  function handleCollectFigure(figure: SiggiFigure): number {
    if (isCollected(figure.id) || collectInFlight.current.has(figure.id)) {
      return 0;
    }
    collectInFlight.current.add(figure.id);
    collect(figure.id);
    // Prefer the active rallye's own collect station over the campus-wide one.
    const activeRallye = activeRallyeId ? rallyes.find((r) => r.id === activeRallyeId) : undefined;
    const rallyeChallenges = activeRallye
      ? activeRallye.challengeIds
          .map((id) => challenges.find((c) => c.id === id))
          .filter((c): c is (typeof challenges)[number] => c !== undefined)
      : [];
    // A step with `figureIds` only takes its own figures; others fall through.
    const collectChallenge =
      rallyeChallenges.find(
        (c): c is CollectFiguresChallenge =>
          c.type === 'collect-figures' && (!c.figureIds || c.figureIds.includes(figure.id))
      ) ??
      challenges.find(
        (c): c is CollectFiguresChallenge => c.type === 'collect-figures' && !c.figureIds
      );
    if (!collectChallenge) {
      return 0;
    }
    const freeChallenge = challenges.find(
      (c): c is CollectFiguresChallenge => c.type === 'collect-figures' && !c.figureIds
    );
    const { points: awarded, completes } = figureCatchAward(
      collectChallenge,
      freeChallenge ? [freeChallenge] : [],
      [...collectedFigureIds, figure.id],
      (id) => statusFor(id) === 'completed'
    );
    for (const c of [collectChallenge, ...completes]) {
      const status = statusFor(c.id);
      if (status === 'available' || status === 'declined') accept(c.id);
    }
    for (const c of completes) complete(c.id);
    addPoints(awarded);
    return awarded;
  }

  // A collect step's target can be met before the rallye reaches it; complete
  // it once current. Waits for all stores to hydrate; the ref stops a double
  // effect run from paying twice.
  const catchUpStep =
    isRallyeHydrated && isChallengesHydrated && isFiguresHydrated
      ? collectStepToCatchUp(
          activeRallyeId ? rallyes.find((r) => r.id === activeRallyeId) : undefined,
          (id) => statusFor(id) === 'completed',
          collectedFigureIds
        )
      : undefined;
  const catchUpInFlight = useRef<string | null>(null);
  useEffect(() => {
    if (!catchUpStep) {
      catchUpInFlight.current = null;
      return;
    }
    if (catchUpInFlight.current === catchUpStep.id) return;
    catchUpInFlight.current = catchUpStep.id;
    complete(catchUpStep.id);
    addPoints(catchUpStep.points);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catchUpStep?.id]);

  const figuresInRange = nearbyFigures(userLocation, collectedFigureIds);

  function checkInFor(poi: Poi | null): CheckInSlot | undefined {
    const challenge = findPlaceChallengeFor(poi);
    const status = challenge ? statusFor(challenge.id) : undefined;
    const withinRange =
      poi && userLocation ? isWithinCheckInRange(userLocation, poiEntrance(poi)) : false;
    if (poi && challenge && status === 'active' && !isChallengeLocked(challenge.id)) {
      return {
        status: 'active',
        withinRange,
        onCheckIn: () => handleCheckIn(challenge),
      };
    }
    // Photo challenge: proved by a saved photo; an open find-place step wins.
    const photo = poi
      ? challenges.find((c) => c.type === 'photo' && c.poiId === poi.id)
      : undefined;
    const photoStatus = photo ? statusFor(photo.id) : undefined;
    if (photo && photoStatus === 'active' && !isChallengeLocked(photo.id)) {
      return { status: 'camera', kind: 'photo', withinRange, onOpen: () => openAr(photoCamera(photo)) };
    }
    // Synthetic POI of a figure-zone navigation.
    const figure = poi ? siggiFigures.find((f) => f.id === poi.id) : undefined;
    if (figure && !isCollected(figure.id)) {
      return {
        status: 'camera',
        kind: 'catch',
        withinRange: figuresInRange.some((f) => f.id === figure.id),
        onOpen: () => openAr('back', 'catch'),
      };
    }
    return status === 'completed' || photoStatus === 'completed' || (figure && isCollected(figure.id))
      ? { status: 'completed' }
      : undefined;
  }

  const checkIn = checkInFor(selectedPoi);
  const arrivalPoi = navTarget ?? selectedPoi;
  const arrivalCheckIn = checkInFor(arrivalPoi);
  const arrivalQuiz = quizFor(arrivalPoi);
  // Once in range, the POI card replaces a still-open route preview.
  const checkInReadyHere =
    (checkIn?.status === 'active' || (checkIn?.status === 'camera' && checkIn.kind === 'photo')) &&
    checkIn.withinRange;

  // Once nothing is left to do at a place, offer the rallye's next station.
  const [continuing, setContinuing] = useState(false);
  const goToStation = useGoToRallyeStation();
  function nextStationFor(
    poi: Poi | null,
    slot: CheckInSlot | undefined,
    quiz: KnowledgeChallenge | undefined,
    onContinue: (step: Challenge, target: Poi | undefined) => void
  ): NextStationSlot | undefined {
    const isDone = (id: string) => statusFor(id) === 'completed';
    const activeRallye = activeRallyeId ? rallyes.find((r) => r.id === activeRallyeId) : undefined;
    // Only a rallye quiz blocks the button; a free quiz stays optional.
    const blockingQuiz = quiz && activeRallye?.challengeIds.includes(quiz.id) && !isDone(quiz.id);
    if (!poi || slot?.status === 'active' || slot?.status === 'camera' || blockingQuiz) {
      return undefined;
    }
    const step = nextStationAfter(activeRallye, poi.id, isDone);
    const target = step && stationTarget(step, collectedFigureIds);
    if (!step || !target) {
      return undefined;
    }
    const targetPoi = stationPoi(target, lang, t);
    const task = siggiTask(step);
    return {
      task: t(task.key, task.params),
      distance:
        targetPoi && userLocation
          ? formatDistance(distanceMeters(userLocation, poiEntrance(targetPoi)), lang)
          : undefined,
      turnName: isGroupMode ? groupMembers[currentMemberIndex] : undefined,
      loading: continuing,
      placeless: target.kind === 'placeless',
      onContinue: () => onContinue(step, targetPoi),
    };
  }

  function selectPoi(poi: Poi) {
    routeRequestId.current += 1;
    setSelectedPoi(poi);
    setRouteRequested(false);
    setRoute(null);
    onPoiOpenChange?.(true);
  }

  function closePoi() {
    routeRequestId.current += 1;
    setSelectedPoi(null);
    onPoiOpenChange?.(false);
  }

  async function handleRequestRoute(targetPoi: Poi | null = selectedPoi) {
    if (!targetPoi) {
      return;
    }
    const requestId = ++routeRequestId.current;
    if (!userLocation) {
      setRouteRequested(true);
      setRoute('noLocation');
      return;
    }
    const accessToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
    if (!accessToken) {
      setRouteRequested(true);
      setRoute('error');
      return;
    }
    setRouteRequested(true);
    setRoute(null);
    let result: RouteState;
    try {
      result =
        (await fetchWalkingRoute(userLocation, poiEntrance(targetPoi), accessToken, lang)) ??
        'error';
    } catch {
      result = 'error';
    }
    if (requestId === routeRequestId.current) {
      setRoute(result);
    }
  }

  useEffect(() => {
    if (!focusRequest) {
      return;
    }
    selectPoi(focusRequest.poi);
    // While the map is still loading the camera ref is null; retry on load.
    if (cameraRef.current) {
      cameraRef.current.setCamera({
        centerCoordinate: focusRequest.poi.coordinate,
        zoomLevel: POI_FOCUS_ZOOM,
        animationDuration: 600,
      });
    } else {
      pendingCameraFocus.current = focusRequest.poi;
    }

    pendingRouteTarget.current = focusRequest.routeTo ? focusRequest.poi : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.nonce]);

  useEffect(() => {
    if (!mapReady || !pendingCameraFocus.current) {
      return;
    }
    const target = pendingCameraFocus.current;
    pendingCameraFocus.current = null;
    cameraRef.current?.setCamera({
      centerCoordinate: target.coordinate,
      zoomLevel: POI_FOCUS_ZOOM,
      animationDuration: 600,
    });
  }, [mapReady]);

  // Fires the pending auto-route once located; after 5 s it fires anyway and
  // resolves to 'noLocation'.
  useEffect(() => {
    if (!pendingRouteTarget.current) {
      return;
    }
    if (userLocation) {
      const target = pendingRouteTarget.current;
      pendingRouteTarget.current = null;
      handleRequestRoute(target);
      return;
    }
    const timeout = setTimeout(() => {
      if (pendingRouteTarget.current) {
        const target = pendingRouteTarget.current;
        pendingRouteTarget.current = null;
        handleRequestRoute(target);
      }
    }, 5000);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLocation, focusRequest?.nonce]);

  const {
    navigating,
    navRoute,
    progress,
    displayPosition,
    cameraHeading,
    rerouting,
    simulate,
    toggleSimulate,
    speedMultiplier,
    cycleSpeed,
    followUser,
    setFollowUser,
    startNavigation: startTurnByTurn,
    exitNavigation,
  } = useTurnByTurn({
    cameraRef,
    permission,
    userLocation,
    setUserLocation,
    language: lang,
    onExit: () => {
      routeRequestId.current += 1;
      setNavTarget(null);
      // exitNavigation() only clears navRoute; the preview route would reappear.
      setRoute(null);
      setRouteRequested(false);
      closePoi();
      cameraRef.current?.setCamera({
        centerCoordinate: userLocation ?? CAMPUS_CENTER,
        zoomLevel: DEFAULT_ZOOM,
        pitch: 0,
        heading: 0,
        animationDuration: 600,
      });
    },
  });

  // Turn-by-turn runs its own watch, so this one pauses meanwhile. High
  // accuracy only near a pending proof place (with hysteresis); `precise` is
  // adjusted during render since it derives from its previous value.
  const proofTargets = pendingPlaceProofPoiIds(challenges, challengeGate)
    .map((poiId) => {
      const poi = campusPois.find((p) => p.id === poiId);
      return poi ? poiEntrance(poi) : undefined;
    })
    .filter((coordinate): coordinate is [number, number] => coordinate !== undefined)
    // Uncaught figures need the same fix quality (30 m catch radius).
    .concat(
      siggiFigures.filter((f) => !collectedFigureIds.includes(f.id)).map((f) => f.coordinate)
    );
  const [precise, setPrecise] = useState(false);
  const nextPrecise = shouldUsePreciseLocation(userLocation, proofTargets, precise);
  if (nextPrecise !== precise) {
    setPrecise(nextPrecise);
  }
  useLocationWatch({
    active: isFocused && permission === 'granted' && !navigating,
    precise,
    setUserLocation,
  });

  // Live map bearing in a store only NavSiggiAvatar subscribes to, so map
  // rotation doesn't re-render this screen every frame.
  const mapBearing = useMapBearingStore();

  useEffect(() => {
    onNavigatingChange?.(navigating);
  }, [navigating, onNavigatingChange]);

  useEffect(() => {
    onArOpenChange?.(arOpen);
  }, [arOpen, onArOpenChange]);

  function startNavigation() {
    if (
      typeof route !== 'object' ||
      route === null ||
      !route.steps?.length ||
      !selectedPoi
    ) {
      return;
    }
    setNavTarget(selectedPoi);
    startTurnByTurn(route, poiEntrance(selectedPoi));
  }

  function cancelRoute() {
    routeRequestId.current += 1;
    setRouteRequested(false);
    setRoute(null);
  }

  // Straight into navigation to the next station without leaving turn-by-turn.
  // On failure navigation ends and the route preview shows the error.
  async function continueNavigationTo(step: Challenge, targetPoi: Poi | undefined) {
    if (!targetPoi) {
      // Placeless questions live in the tours tab.
      exitNavigation();
      goToStation(step);
      return;
    }
    const requestId = ++routeRequestId.current;
    const accessToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
    let result: RouteState = 'noLocation';
    if (userLocation && accessToken) {
      setContinuing(true);
      try {
        result =
          (await fetchWalkingRoute(userLocation, poiEntrance(targetPoi), accessToken, lang)) ??
          'error';
      } catch {
        result = 'error';
      }
      setContinuing(false);
    } else if (userLocation) {
      result = 'error';
    }
    if (requestId !== routeRequestId.current) {
      return;
    }
    if (typeof result === 'object' && result?.steps?.length) {
      const keepSimulating = simulate;
      setSelectedPoi(targetPoi);
      setRoute(result);
      setRouteRequested(true);
      setNavTarget(targetPoi);
      startTurnByTurn(result, poiEntrance(targetPoi));
      // startTurnByTurn switches the demo walk off; keep it running.
      if (keepSimulating) {
        toggleSimulate();
      }
      return;
    }
    exitNavigation();
    selectPoi(targetPoi);
    setRouteRequested(true);
    setRoute(result);
  }

  function previewStation(step: Challenge, targetPoi: Poi | undefined) {
    if (!targetPoi) {
      closePoi();
      goToStation(step);
      return;
    }
    selectPoi(targetPoi);
    cameraRef.current?.setCamera({
      centerCoordinate: targetPoi.coordinate,
      zoomLevel: POI_FOCUS_ZOOM,
      animationDuration: 600,
    });
    handleRequestRoute(targetPoi);
  }

  function handleCenterMap() {
    if (!userLocation) {
      return;
    }
    if (navigating) {
      // The chase camera re-centers itself; a setCamera here would compete with it.
      setFollowUser(true);
      return;
    }
    cameraRef.current?.setCamera({
      centerCoordinate: userLocation,
      zoomLevel: DEFAULT_ZOOM,
      animationDuration: 600,
    });
  }

  return (
    <View style={styles.container}>
      <Mapbox.MapView
        style={styles.map}
        styleURL={MAP_STYLE_URLS[mapStyle ?? 'standard']}
        onDidFinishLoadingMap={() => setMapReady(true)}
        onCameraChanged={(state) => {
          mapBearing.set(state.properties.heading);
          // Only gestures count: our own setCamera calls fire this too.
          if (navigating && followUser && state.gestures.isGestureActive) {
            setFollowUser(false);
          }
        }}>
        {/* Hides Mapbox's POI labels; road labels stay. */}
        <Mapbox.StyleImport
          id="basemap"
          existing
          config={{ showPointOfInterestLabels: false }}
        />
        <Mapbox.Camera
          ref={cameraRef}
          defaultSettings={{
            centerCoordinate: CAMPUS_CENTER,
            zoomLevel: DEFAULT_ZOOM,
          }}
        />
        {/* The native puck shows real GPS only, so it hides while navigating
            (position may be simulated) or with a pinned dev location. */}
        {permission === 'granted' && !navigating && !DEV_FIXED_LOCATION && (
          <Mapbox.LocationPuck
            visible
            puckBearing="heading"
            puckBearingEnabled
            pulsing={{ isEnabled: true }}
          />
        )}
        {DEV_FIXED_LOCATION && !navigating && userLocation && (
          <Mapbox.MarkerView
            id="dev-user-marker"
            coordinate={userLocation}
            allowOverlap
            pointerEvents="none"
          >
            <View style={[styles.navPuckRing, styles.devPuckRing]}>
              <View style={styles.navPuckDot} />
            </View>
          </Mapbox.MarkerView>
        )}
        {navigating && displayPosition && (
          <Mapbox.MarkerView
            id="nav-user-marker"
            coordinate={displayPosition}
            anchor={{ x: 0.5, y: NAV_SIGGI_FEET_FRACTION }}
            allowOverlap
            pointerEvents="none"
          >
            {/* The ring renders first so the GL canvas sits on top of it. */}
            <View style={styles.navSiggi} pointerEvents="none">
              <View style={styles.navPuckRing} />
              <NavSiggiAvatar
                size={NAV_SIGGI_SIZE}
                walking={!progress?.arrived}
                heading={cameraHeading}
                followUser={followUser}
                mapBearing={mapBearing}
              />
            </View>
          </Mapbox.MarkerView>
        )}
        {/* Separate MarkerViews so the rings animate (see PulseRing). */}
        {!navigating &&
          campusPois
            .filter((poi) => poiHasOpenChallenge(poi.id, challenges, challengeGate))
            .map((poi) => (
              <Mapbox.MarkerView
                key={`challenge-ring-${poi.id}`}
                id={`challenge-ring-${poi.id}`}
                coordinate={poi.coordinate}
                anchor={{ x: 0.5, y: 0.5 }}
                pointerEvents="none"
              >
                <PulseRing color={Palette.game} />
              </Mapbox.MarkerView>
            ))}
        {!navigating && selectedPoi && (
          <Mapbox.MarkerView
            id="selected-poi-glow"
            coordinate={selectedPoi.coordinate}
            anchor={{ x: 0.5, y: 0.5 }}
            pointerEvents="none"
          >
            <PulseRing color={Palette.accent} />
          </Mapbox.MarkerView>
        )}
        {/* POI markers are hidden while navigating, so the flag marks the goal. */}
        {(() => {
          const goal = navigating ? navTarget : null;
          if (!goal) {
            return null;
          }
          return (
            <Mapbox.MarkerView
              id="route-goal"
              coordinate={poiEntrance(goal)}
              anchor={GOAL_FLAG_ANCHOR}
              // MarkerViews hide each other on overlap by default.
              allowOverlap
              allowOverlapWithPuck
              pointerEvents="none"
            >
              <GoalFlag />
            </Mapbox.MarkerView>
          );
        })()}
        {/* PointAnnotation, not MarkerView: MarkerView lags while dragging on
            Android. The key changes on load to avoid blank snapshots after a
            cold reload. */}
        {!navigating && campusPois.map((poi) => (
          <Mapbox.PointAnnotation
            key={`${poi.id}-${mapReady ? 'ready' : 'loading'}`}
            id={poi.id}
            coordinate={poi.coordinate}
            selected={selectedPoi?.id === poi.id}
            onSelected={() => selectPoi(poi)}
          >
            <View
              accessibilityRole="button"
              accessibilityLabel={poi.name}
              style={styles.markerWrapper}>
              <View
                style={[
                  styles.marker,
                  { backgroundColor: POI_CATEGORY_COLOR[poi.category] },
                ]}>
                <Ionicons
                  name={POI_CATEGORY_ICON[poi.category]}
                  size={18}
                  color="#FFFFFF"
                  style={styles.markerIcon}
                />
              </View>
              <View style={styles.markerLabelWrapper} pointerEvents="none">
                <ThemedText
                  numberOfLines={1}
                  style={[styles.markerLabel, { color: POI_CATEGORY_COLOR[poi.category] }]}>
                  {poi.name}
                </ThemedText>
              </View>
            </View>
          </Mapbox.PointAnnotation>
        ))}
        {(() => {
          const lineRoute = navigating
            ? navRoute
            : typeof route === 'object'
              ? route
              : null;
          if (!lineRoute) {
            return null;
          }
          // While walking, drop the part already behind. At the destination
          // this collapses to one point, which is not a valid LineString.
          const coordinates =
            navigating && userLocation
              ? trimPathToRemaining(lineRoute.coordinates, userLocation)
              : lineRoute.coordinates;
          if (coordinates.length < 2) {
            return null;
          }
          const routeColor = navigating ? Palette.game : Palette.primary;
          return (
            <>
              <Mapbox.ShapeSource
                id="walking-route-source"
                shape={{
                  type: 'Feature',
                  properties: {},
                  geometry: { type: 'LineString', coordinates },
                }}
              >
                <Mapbox.LineLayer
                  id="walking-route-line"
                  style={{
                    lineColor: routeColor,
                    lineWidth: navigating ? 7 : 4,
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
              </Mapbox.ShapeSource>
              {/* Curated shortcuts the routing graph lacks. */}
              <Mapbox.ShapeSource
                id="campus-shortcuts-source"
                shape={{
                  type: 'MultiLineString',
                  coordinates: campusShortcuts.map((s) => s.coordinates),
                }}
              >
                <Mapbox.LineLayer
                  id="campus-shortcuts-line"
                  style={{
                    lineColor: routeColor,
                    lineWidth: navigating ? 5 : 3,
                    lineDasharray: [1, 2],
                    lineCap: 'butt',
                    lineJoin: 'round',
                  }}
                />
              </Mapbox.ShapeSource>
            </>
          );
        })()}
      </Mapbox.MapView>
      {!mapReady && (
        <View style={styles.mapLoadingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color={Palette.primary} />
          <ThemedText type="small" style={styles.mapLoadingText}>
            {t('map.mapLoading')}
          </ThemedText>
        </View>
      )}

      {/* Hidden while a card is up: the cards have no zIndex, so this
          button's zIndex would float above them. */}
      {!arOpen && (!selectedPoi || (navigating && !progress?.arrived)) && (
        <View
          style={[
            styles.arToggleContainer,
            {
              bottom:
                (navigating ? MY_LOCATION_BOTTOM_NAVIGATING : MY_LOCATION_BOTTOM) +
                44 +
                Spacing.two,
            },
          ]}
          pointerEvents="box-none">
          {figuresInRange.length > 0 && <SiggiNearbyPulse />}
          <Pressable
            style={styles.myLocationButton}
            onPress={() => openAr()}
            accessibilityRole="button"
            accessibilityLabel={
              figuresInRange.length > 0
                ? `${t('map.siggiNearby')} ${t('map.siggiNearbyAction')}`
                : t('map.arToggle')
            }>
            <Ionicons name="camera" size={24} color={Palette.primary} />
          </Pressable>
        </View>
      )}

      {/* Doubles as "re-center" while navigating; hidden once arrived so it
          doesn't float over the arrival card. */}
      {permission === 'granted' &&
        userLocation &&
        (!selectedPoi || (navigating && !progress?.arrived)) && (
        <View
          style={[
            styles.myLocationContainer,
            { bottom: navigating ? MY_LOCATION_BOTTOM_NAVIGATING : MY_LOCATION_BOTTOM },
          ]}
          pointerEvents="box-none">
          <Pressable
            style={styles.myLocationButton}
            onPress={handleCenterMap}
            accessibilityRole="button"
            accessibilityLabel={t(navigating ? 'map.nav.recenter' : 'map.myLocation')}
          >
            <Ionicons
              name="navigate"
              size={24}
              color={navigating && !followUser ? Palette.game : Palette.primary}
            />
          </Pressable>
        </View>
      )}

      {permission === 'denied' && (
        <ThemedView type="backgroundElement" style={styles.banner}>
          <ThemedText type="small">{t('map.locationDeniedBanner')}</ThemedText>
        </ThemedView>
      )}
      {selectedPoi && (!routeRequested || (!navigating && checkInReadyHere)) && (
        <PoiDetailCard
          poi={selectedPoi}
          onClose={closePoi}
          // Standing at the place, a route there is pointless.
          onRoute={checkInReadyHere ? undefined : () => handleRequestRoute()}
          checkIn={checkIn}
          nextStation={nextStationFor(selectedPoi, checkIn, undefined, previewStation)}
        />
      )}
      {routeRequested && !navigating && !checkInReadyHere && (
        <RouteSummaryCard route={route} onCancel={cancelRoute} onStart={startNavigation} />
      )}
      {rewardPoints !== null && (
        <View style={styles.rewardOverlay} pointerEvents="none">
          <PointsBurst points={rewardPoints} onDone={() => setRewardPoints(null)} />
        </View>
      )}
      {navigating && progress && navRoute && (
        <NavigationView
          steps={navRoute.steps ?? []}
          progress={progress}
          destinationName={navTarget?.name ?? ''}
          rerouting={rerouting}
          simulate={{
            enabled: simulate,
            onToggle: toggleSimulate,
            speedMultiplier,
            onCycleSpeed: cycleSpeed,
          }}
          onExit={exitNavigation}
          arrivalCheckIn={arrivalCheckIn}
          arrivalQuiz={
            arrivalQuiz
              ? { challenge: arrivalQuiz, onComplete: () => handleQuizComplete(arrivalQuiz) }
              : undefined
          }
          nextStation={nextStationFor(arrivalPoi, arrivalCheckIn, arrivalQuiz, continueNavigationTo)}
        />
      )}
      {/* After NavigationView so the arrival card can't cover it. */}
      {unacknowledgedRallye && (
        <View style={styles.celebrationOverlay} pointerEvents="box-none">
          <CelebrationCard
            title={t('rewards.rallyeComplete')}
            body={unacknowledgedRallye.title[lang]}
            points={unacknowledgedRallye.rewardPoints}
            primaryAction={{
              label: t('rewards.continue'),
              onPress: () => {
                acknowledgeRallye(unacknowledgedRallye.id);
                if (navigating && progress?.arrived) {
                  exitNavigation();
                }
              },
            }}
          />
        </View>
      )}
      {arOpen && (
        <ArView
          userLocation={userLocation}
          nearbyFigures={figuresInRange}
          onCollectFigure={handleCollectFigure}
          onSavePhoto={handleSavePhoto}
          onCleanupTemp={photoStore.removeTempFile}
          onClose={closeAr}
          initialFacing={arFacing}
          mode={arMode}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  mapLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  mapLoadingText: {
    color: Palette.primary,
  },
  banner: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    top: Spacing.six,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  // Only the dot sizes the annotation's anchor box; the label is absolute so
  // the dot stays on poi.coordinate.
  markerWrapper: {
    alignItems: 'center',
  },
  marker: {
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Android pads icon-font glyphs, which breaks centering.
  markerIcon: {
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  markerLabelWrapper: {
    position: 'absolute',
    top: 36,
    width: 120,
    left: -44, // centers the 120-wide label under the 32-wide dot
    alignItems: 'center',
  },
  markerLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: Spacing.one,
    paddingVertical: 2,
    borderRadius: Radii.sm,
    textAlign: 'center',
    maxWidth: 112,
    // Android's font padding smudges small bold text.
    includeFontPadding: false,
  },
  navSiggi: {
    width: NAV_SIGGI_SIZE,
    height: NAV_SIGGI_SIZE * 1.3,
    alignItems: 'center',
  },
  navPuckRing: {
    position: 'absolute',
    alignSelf: 'center',
    top: NAV_SIGGI_SIZE * 1.3 * NAV_SIGGI_FEET_FRACTION - NAV_PUCK_RING_SIZE / 2,
    width: NAV_PUCK_RING_SIZE,
    height: NAV_PUCK_RING_SIZE,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0, 56, 95, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  devPuckRing: {
    position: 'relative',
    top: 0,
  },
  navPuckDot: {
    width: 16,
    height: 16,
    borderRadius: Radii.pill,
    backgroundColor: Palette.primary,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  rewardOverlay: {
    position: 'absolute',
    top: '35%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  celebrationOverlay: {
    position: 'absolute',
    zIndex: 10,
    elevation: 10,
    top: 0,
    left: Spacing.four,
    right: Spacing.four,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myLocationContainer: {
    position: 'absolute',
    right: Spacing.four,
    zIndex: 10,
  },
  myLocationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...Depth.raised,
  },
  arToggleContainer: {
    // `bottom` is set inline, one slot above the my-location button.
    position: 'absolute',
    right: Spacing.four,
    zIndex: 10,
  },
  siggiNearbyRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: Palette.game,
  },
  pulseRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
  },
});
