import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Depth, Palette, Radii, Surface } from '@/constants/theme';
import type { SiggiFigure } from '@/data/siggi-figures';
import { SiggiModel } from '@/modules/siggi/appearance/siggi-model';
import { useAppLanguage } from '@/i18n/use-app-language';

// Largest size that still fits on a typical phone once centered on its anchor.
const AVATAR_WIDTH = 380;
const AVATAR_HEIGHT = AVATAR_WIDTH * 1.3;
export const SIGGI_MARKER_WIDTH = AVATAR_WIDTH;
// Touch target covers just Siggi's body (lower middle of the canvas box), not
// the transparent margins.
const CUE_EXTENSION = 72;
const HIT_AREA = {
  left: AVATAR_WIDTH * 0.25,
  top: AVATAR_HEIGHT * 0.4,
  width: AVATAR_WIDTH * 0.5,
  // Extends over name and hold cue; the container pads its bottom by the same
  // amount because Android drops touches outside the parent's bounds.
  height: AVATAR_HEIGHT * 0.6 + CUE_EXTENSION,
};
// Pulse ring and hold fill share this size so they read as one concentric pair.
const HOLD_FILL_SIZE = AVATAR_WIDTH * 0.4;

const HOLD_DURATION_MS = 900;

function SightingPulse() {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.out(Easing.ease) }),
      -1,
    );
  }, [progress]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - progress.value),
    transform: [{ scale: 1 + progress.value * 0.7 }],
  }));

  return <Animated.View pointerEvents="none" style={[styles.ring, ringStyle]} />;
}

function HoldCue({ label }: { label: string }) {
  const bounce = useSharedValue(0);

  useEffect(() => {
    bounce.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 450, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 450, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
    );
  }, [bounce]);

  const cueStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bounce.value }] }));

  return (
    <Animated.View
      pointerEvents="none"
      testID="ar-hold-cue"
      importantForAccessibility="no"
      style={[styles.cue, cueStyle]}>
      <Ionicons name="finger-print" size={20} color="#FFFFFF" />
      <ThemedText type="smallBold" style={styles.cueText}>
        {label}
      </ThemedText>
    </Animated.View>
  );
}

// A growing solid circle instead of a radial wipe, which would need react-native-svg.
function HoldFill({ progress, pop }: { progress: SharedValue<number>; pop: SharedValue<number> }) {
  const fillStyle = useAnimatedStyle(() => ({
    opacity: progress.value * 0.85,
    transform: [{ scale: (0.5 + progress.value * 0.5) * pop.value }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.holdFill, fillStyle]} />;
}

// Hold-to-catch: a plain JS timer fires onPress (testable with fake timers);
// holdProgress only drives the visuals. Memoized because the AR view re-renders
// on every compass change and this subtree holds a GL canvas.
export const SiggiArMarker = memo(function SiggiArMarker({
  figure,
  onPress,
  onHoldStart,
  showHoldCue = false,
}: {
  figure: SiggiFigure;
  onPress: (figure: SiggiFigure) => void;
  /** Lets the host pin the figure for the rest of the catch. */
  onHoldStart?: (figure: SiggiFigure) => void;
  showHoldCue?: boolean;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const [glFailed, setGlFailed] = useState(false);
  const [holding, setHolding] = useState(false);
  const holdProgress = useSharedValue(0);
  const catchPop = useSharedValue(1);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleGlError = useCallback(() => setGlFailed(true), []);

  useEffect(
    () => () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
    },
    []
  );

  function catchNow() {
    catchPop.value = withSequence(withTiming(1.3, { duration: 120 }), withTiming(1, { duration: 180 }));
    onPress(figure);
  }

  function handlePressIn() {
    setHolding(true);
    onHoldStart?.(figure);
    holdProgress.value = withTiming(1, { duration: HOLD_DURATION_MS, easing: Easing.linear });
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      catchNow();
    }, HOLD_DURATION_MS);
  }

  function handlePressOut() {
    setHolding(false);
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    holdProgress.value = withTiming(0, { duration: 150 });
  }

  // A screen-reader double tap is too short to hold, so 'activate' catches directly.
  function handleAccessibilityAction(event: { nativeEvent: { actionName: string } }) {
    if (event.nativeEvent.actionName === 'activate') catchNow();
  }

  return (
    <View style={styles.container} pointerEvents="box-none">
      <View style={styles.avatarWrap} pointerEvents="box-none">
        <SightingPulse />
        <HoldFill progress={holdProgress} pop={catchPop} />
        {glFailed ? (
          <View style={styles.avatar} pointerEvents="none">
            <ThemedText type="title" style={styles.letter}>
              S
            </ThemedText>
          </View>
        ) : (
          <SiggiModel
            equipped={figure.equipped}
            interactive={false}
            onGlError={handleGlError}
          />
        )}
        <ThemedText
          type="smallBold"
          style={styles.name}
          numberOfLines={1}
          pointerEvents="none"
          importantForAccessibility="no">
          {figure.name[lang]}
        </ThemedText>
        {showHoldCue && !holding && <HoldCue label={t('ar.holdToCatchCue')} />}
      </View>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={figure.name[lang]}
        accessibilityHint={t('ar.holdToCatchHint')}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={handleAccessibilityAction}
        testID={`siggi-figure-${figure.id}`}
        style={styles.hitArea}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingBottom: CUE_EXTENSION,
    // The host positions by the top edge; this re-centers the box on that point.
    marginTop: -AVATAR_HEIGHT / 2,
  },
  avatarWrap: {
    width: AVATAR_WIDTH,
    height: AVATAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hitArea: {
    position: 'absolute',
    ...HIT_AREA,
  },
  avatar: {
    width: AVATAR_WIDTH,
    height: AVATAR_WIDTH,
    borderRadius: Radii.pill,
    backgroundColor: Palette.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: Surface.card,
    ...Depth.raised,
  },
  ring: {
    position: 'absolute',
    bottom: -HOLD_FILL_SIZE * 0.15,
    width: HOLD_FILL_SIZE,
    height: HOLD_FILL_SIZE,
    borderRadius: HOLD_FILL_SIZE / 2,
    borderWidth: 3,
    borderColor: Palette.secondary,
  },
  holdFill: {
    position: 'absolute',
    bottom: -HOLD_FILL_SIZE * 0.15,
    width: HOLD_FILL_SIZE,
    height: HOLD_FILL_SIZE,
    borderRadius: HOLD_FILL_SIZE / 2,
    backgroundColor: Palette.game,
  },
  cue: {
    position: 'absolute',
    bottom: -68,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    backgroundColor: Palette.game,
    ...Depth.raised,
  },
  cueText: { color: '#FFFFFF' },
  letter: { color: Surface.card, fontSize: 22, fontWeight: 'bold' },
  name: {
    position: 'absolute',
    bottom: -28,
    alignSelf: 'center',
    color: '#FFFFFF',
    maxWidth: 160,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowRadius: 4,
  },
});
