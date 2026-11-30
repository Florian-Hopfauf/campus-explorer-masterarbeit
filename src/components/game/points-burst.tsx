import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Motion, Palette } from '@/constants/theme';

const EXIT_DISTANCE = 260;
const FADE_IN_MS = 150;
const HOLD_MS = 850;
const FADE_OUT_MS = 300;

/** Total on-screen time, for hosts that wait for the burst. */
export const POINTS_BURST_DURATION_MS = FADE_IN_MS + HOLD_MS + FADE_OUT_MS;

export function PointsBurst({ points, onDone }: { points: number; onDone?: () => void }) {
  const scale = useSharedValue(0.3);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    scale.value = withSequence(
      withSpring(1.3, Motion.reward.spring),
      withDelay(300, withTiming(0.35, { duration: 650 }))
    );
    translateY.value = withDelay(500, withTiming(-EXIT_DISTANCE, { duration: 650 }));
    opacity.value = withSequence(
      withTiming(1, { duration: FADE_IN_MS }),
      withDelay(
        HOLD_MS,
        withTiming(0, { duration: FADE_OUT_MS }, (finished) => {
          if (finished && onDone) {
            runOnJS(onDone)();
          }
        })
      )
    );
    // one-shot on mount by design
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.container, animatedStyle]}>
      <ThemedText type="display" style={styles.text}>{`+${points} ⭐`}</ThemedText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  text: { color: Palette.gameDark },
});
