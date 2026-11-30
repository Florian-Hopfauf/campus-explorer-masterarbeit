import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { PointsBurst, POINTS_BURST_DURATION_MS } from '@/components/game/points-burst';
import { ThemedText } from '@/components/themed-text';
import { Depth, Palette, Radii, Spacing } from '@/constants/theme';
import type { SiggiFigure } from '@/data/siggi-figures';
import type { LngLat } from '@/modules/map/directions';
import { bearing } from '@/modules/map/navigation/route-steps';
import { SiggiModel } from '@/modules/siggi/appearance/siggi-model';
import { useAppLanguage } from '@/i18n/use-app-language';

import { PhotoCaptureControls, type CameraFacing } from './photo-capture';
import { figureInSight, relativeBearing } from './projection';
import { SIGGI_MARKER_WIDTH, SiggiArMarker } from './siggi-ar-marker';
import { useCompassHeading } from './use-compass-heading';

// A plain timer, not PointsBurst's onDone, so scene shrink and card share one clock.
const CELEBRATION_DURATION_MS = 2500;

// Full-screen AR overlay. Camera mode: photo camera with Siggi. Catch mode: one
// nearby figure to catch. No POI markers: positioning was too imprecise outdoors.

// Figure top as a fraction of the window (not container) height, clearing the
// back button.
const FIGURE_Y = 0.4;

export function ArView({
  userLocation,
  nearbyFigures,
  onCollectFigure,
  onSavePhoto,
  onCleanupTemp,
  onClose,
  active = true,
  initialFacing = 'back',
  mode = 'camera',
}: {
  userLocation: LngLat | null;
  /** Uncollected figures in sighting range, pre-filtered by the host. */
  nearbyFigures: SiggiFigure[];
  /** Returns the points awarded. */
  onCollectFigure: (figure: SiggiFigure) => number;
  /** Resolves to the points earned (0 = none); a rejection means nothing was saved. */
  onSavePhoto: (composedUri: string) => Promise<number>;
  onCleanupTemp: (uri: string) => Promise<unknown>;
  onClose: () => void;
  /** False while the host is hidden: releases compass and camera without unmounting. */
  active?: boolean;
  initialFacing?: CameraFacing;
  mode?: 'camera' | 'catch';
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraFacing>(initialFacing);
  const [currentMode, setCurrentMode] = useState(mode);
  const catchMode = currentMode === 'catch';

  // quality 0.5: the compose step flattens the shot to screen size anyway.
  async function takePicture(): Promise<string | null> {
    if (!cameraRef.current) return null;
    const photo = await cameraRef.current.takePictureAsync({ exif: false, quality: 0.5 });
    return photo?.uri ?? null;
  }

  // Only catch mode needs the compass.
  const { heading } = useCompassHeading({
    enabled: active && catchMode,
  });

  // One-shot permission request on first open.
  const requested = useRef(false);
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain && !requested.current) {
      requested.current = true;
      requestPermission();
    }
  }, [permission, requestPermission]);

  const hasCamera = permission?.granted === true;
  // Denied for good: only the system settings can change it.
  const permanentlyDenied =
    permission !== null && !permission.granted && !permission.canAskAgain;

  // Re-read the permission when returning from the system settings.
  useEffect(() => {
    if (hasCamera) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') getPermission?.();
    });
    return () => sub.remove();
  }, [hasCamera, getPermission]);

  const [celebration, setCelebration] = useState<{ points: number; figure: SiggiFigure } | null>(
    null
  );
  // Shrinks the scene behind the catch popup, revealing the black container as a letterbox.
  const sceneScale = useSharedValue(1);
  const sceneAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sceneScale.value }],
  }));

  useEffect(() => {
    if (!celebration) {
      sceneScale.value = withTiming(1, { duration: 250 });
      return;
    }
    sceneScale.value = withTiming(0.88, { duration: 350 });
    const id = setTimeout(() => {
      setCelebration(null);
      onClose();
    }, CELEBRATION_DURATION_MS);
    return () => clearTimeout(id);
  }, [celebration, sceneScale, onClose]);

  // Ref keeps the memoized marker's callback stable across host renders.
  const onCollectFigureRef = useRef(onCollectFigure);
  onCollectFigureRef.current = onCollectFigure;

  const handleFigurePress = useCallback((figure: SiggiFigure) => {
    const points = onCollectFigureRef.current(figure);
    if (points > 0) {
      setCelebration({ points, figure });
    }
  }, []);

  // Only set for points > 0; then back to the map, where any station celebration waits.
  const [photoReward, setPhotoReward] = useState<number | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (photoReward === null) return;
    const id = setTimeout(() => {
      setPhotoReward(null);
      onClose();
    }, POINTS_BURST_DURATION_MS + 200);
    return () => clearTimeout(id);
  }, [photoReward, onClose]);

  const onSavePhotoRef = useRef(onSavePhoto);
  onSavePhotoRef.current = onSavePhoto;
  const handleSavePhoto = useCallback(async (composedUri: string) => {
    // Errors propagate: photo-capture shows its error state on rejection.
    const points = await onSavePhotoRef.current(composedUri);
    if (points > 0 && mounted.current) setPhotoReward(points);
    return points;
  }, []);

  // One figure, loosely anchored: shown while the user faces roughly its way, or
  // always without compass/location. Pinned on first sight because GPS jitter can
  // drop it out of range mid-catch; once a hold begins it stays until close.
  const pinnedFigure = useRef<SiggiFigure | null>(null);
  if (catchMode && pinnedFigure.current === null && nearbyFigures.length > 0) {
    pinnedFigure.current = nearbyFigures[0];
  }
  const heldFigure = useRef<SiggiFigure | null>(null);
  const sightedFigureId = useRef<string | null>(null);
  const figureCandidates = pinnedFigure.current ? [pinnedFigure.current] : [];
  const shownFigure =
    heldFigure.current ??
    figureCandidates.find(
      (f) =>
        heading === null ||
        userLocation === null ||
        figureInSight(heading, bearing(userLocation, f.coordinate), sightedFigureId.current === f.id)
    ) ??
    null;
  sightedFigureId.current = shownFigure?.id ?? null;
  // Not in sight: an edge hint shows which way to turn.
  const figureOffDeg =
    shownFigure === null && figureCandidates.length > 0 && heading !== null && userLocation !== null
      ? relativeBearing(heading, bearing(userLocation, figureCandidates[0].coordinate))
      : null;

  const handleFigureHoldStart = useCallback((figure: SiggiFigure) => {
    heldFigure.current = figure;
  }, []);

  return (
    <View style={styles.container} testID="ar-view">
      <Animated.View style={[styles.scene, sceneAnimatedStyle]}>
      {/* null: still loading, avoid flashing the fallback. */}
      {permission === null ? null : hasCamera ? (
        active && (
          // mirror: the saved shot must match the preview Siggi was placed on.
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={facing}
            mirror={facing === 'front'}
            testID="ar-camera"
          />
        )
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]} testID="ar-fallback">
          {permanentlyDenied && (
            <Pressable
              onPress={() => Linking.openSettings()}
              accessibilityRole="button"
              style={styles.settingsButton}>
              <Ionicons name="settings-outline" size={18} color={Palette.primary} />
              <ThemedText type="smallBold">{t('ar.openSettings')}</ThemedText>
            </Pressable>
          )}
        </View>
      )}

      {shownFigure && (
        <View
          key={shownFigure.id}
          style={[
            styles.figureSlot,
            { left: (width - SIGGI_MARKER_WIDTH) / 2, top: FIGURE_Y * height },
          ]}
          pointerEvents="box-none">
          <SiggiArMarker
            figure={shownFigure}
            onPress={handleFigurePress}
            onHoldStart={handleFigureHoldStart}
            showHoldCue={catchMode}
          />
        </View>
      )}

      {figureOffDeg !== null && (
        <View
          testID="ar-figure-edge"
          style={[
            styles.edgeArrow,
            figureOffDeg < 0 ? styles.edgeLeft : styles.edgeRight,
            { top: height * 0.35 },
          ]}>
          {figureOffDeg < 0 && <Ionicons name="chevron-back" size={28} color="#FFFFFF" />}
          <ThemedText type="smallBold" style={styles.edgeText} numberOfLines={1}>
            {figureCandidates[0].name[lang]}
          </ThemedText>
          {figureOffDeg >= 0 && <Ionicons name="chevron-forward" size={28} color="#FFFFFF" />}
        </View>
      )}

      </Animated.View>

      {celebration && (
        <View style={styles.celebrationBackdrop} pointerEvents="none" testID="ar-catch-popup">
          <GameCard style={styles.celebrationCard}>
            <View style={styles.celebrationSiggiBox}>
              <SiggiModel equipped={celebration.figure.equipped} interactive={false} />
            </View>
            <ThemedText type="title" style={styles.celebrationName}>
              {t('ar.figureCaught', { name: celebration.figure.name[lang] })}
            </ThemedText>
            <PointsBurst points={celebration.points} />
          </GameCard>
        </View>
      )}

      {photoReward !== null && (
        <View style={styles.photoRewardLayer} pointerEvents="none" testID="ar-photo-reward">
          <PointsBurst points={photoReward} />
        </View>
      )}

      {catchMode && !celebration && (
        <View style={[styles.hintBanner, { top: insets.top + Spacing.six }]}>
          <ThemedText type="small">
            {t(shownFigure || figureOffDeg === null ? 'ar.catchHint' : 'ar.catchTurnHint')}
          </ThemedText>
        </View>
      )}

      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('ar.backToMap')}
        style={[styles.backButton, { bottom: insets.bottom + Spacing.four }]}>
        <Ionicons name="map" size={20} color={Palette.primary} />
        <ThemedText type="smallBold">{t('ar.backToMap')}</ThemedText>
      </Pressable>

      {hasCamera && active && !catchMode && (
        <PhotoCaptureControls
          takePicture={takePicture}
          onSavePhoto={handleSavePhoto}
          onCleanupTemp={onCleanupTemp}
          facing={facing}
          onToggleFacing={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
        />
      )}

      {/* After the photo controls so it sits above the draggable Siggi. */}
      {!catchMode && nearbyFigures.length > 0 && (
        <GameButton
          label={t('challenges.catchAction')}
          icon="hand-left"
          onPress={() => {
            setFacing('back');
            setCurrentMode('catch');
          }}
          testID="ar-catch-siggi"
          style={[styles.catchButton, { top: insets.top + Spacing.six }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
    backgroundColor: '#000000',
  },
  scene: {
    ...StyleSheet.absoluteFill,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  fallback: {
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 120,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radii.pill,
    backgroundColor: '#FFFFFF',
    ...Depth.raised,
  },
  figureSlot: {
    position: 'absolute',
    width: SIGGI_MARKER_WIDTH,
    alignItems: 'center',
  },
  celebrationBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  photoRewardLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  celebrationCard: {
    alignItems: 'center',
    minWidth: 220,
  },
  celebrationSiggiBox: {
    width: 120,
    height: 120 * 1.3,
  },
  celebrationName: {
    textAlign: 'center',
  },
  hintBanner: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '80%',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  edgeArrow: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    maxWidth: 160,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 2,
    borderColor: Palette.game,
  },
  edgeLeft: {
    left: Spacing.two,
  },
  edgeRight: {
    right: Spacing.two,
  },
  edgeText: {
    color: '#FFFFFF',
    flexShrink: 1,
  },
  catchButton: {
    position: 'absolute',
    alignSelf: 'center',
    minHeight: 48,
    ...Depth.raised,
  },
  backButton: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radii.pill,
    backgroundColor: '#FFFFFF',
    ...Depth.raised,
  },
});
