import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Palette } from '@/constants/theme';

/** Box size and where the pole's foot sits in it, so callers can anchor the marker. */
export const GOAL_FLAG_SIZE = { width: 56, height: 56 } as const;
export const GOAL_FLAG_ANCHOR = { x: 16 / 56, y: 53 / 56 } as const;

const CELL = 8;
const COLS = 4;
const ROWS = 3;

/** Waving finish flag; the pole's foot is at GOAL_FLAG_ANCHOR. No wave under reduced motion. */
export function GoalFlag() {
  const reduceMotion = useReducedMotion();
  const wave = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    wave.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [reduceMotion, wave]);

  const clothStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -(COLS * CELL) / 2 },
      { scaleX: 1 - 0.12 * wave.value },
      { translateX: (COLS * CELL) / 2 },
      { skewY: `${-4 + 8 * wave.value}deg` },
    ],
  }));

  return (
    <View style={styles.box} pointerEvents="none" testID="goal-flag">
      <View style={styles.shadow} />
      <View style={styles.pole} />
      <View style={styles.knob} />
      <Animated.View style={[styles.cloth, clothStyle]}>
        {Array.from({ length: ROWS * COLS }, (_, i) => {
          const dark = (Math.floor(i / COLS) + (i % COLS)) % 2 === 0;
          return (
            <View
              key={i}
              style={[styles.cell, { backgroundColor: dark ? Palette.game : Palette.onColor }]}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { ...GOAL_FLAG_SIZE },
  shadow: {
    position: 'absolute',
    left: 4,
    bottom: 0,
    width: 24,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  pole: {
    position: 'absolute',
    left: 14,
    bottom: 3,
    width: 4,
    height: 50,
    borderRadius: 2,
    backgroundColor: Palette.primaryEdge,
  },
  knob: {
    position: 'absolute',
    left: 12,
    top: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.accent,
    borderWidth: 1,
    borderColor: Palette.accentEdge,
  },
  cloth: {
    position: 'absolute',
    left: 18,
    top: 4,
    width: COLS * CELL,
    height: ROWS * CELL,
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
    borderRadius: 2,
    borderWidth: 1,
    borderColor: Palette.gameEdge,
  },
  cell: { width: CELL - 0.5, height: CELL - 0.5 },
});
