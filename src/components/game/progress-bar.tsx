import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Motion, Palette, Surface } from '@/constants/theme';

export function ProgressBar({
  progress,
  height = 12,
  trackColor = Surface.sand,
  fillColor = Palette.accent,
  accessibilityLabel,
}: {
  /** 0..1; values outside the range are clamped. */
  progress: number;
  height?: number;
  trackColor?: string;
  fillColor?: string;
  accessibilityLabel?: string;
}) {
  const clamped = Math.min(1, Math.max(0, progress));
  const widthPct = useSharedValue(clamped * 100);

  useEffect(() => {
    widthPct.value = withSpring(clamped * 100, Motion.reward.spring);
  }, [clamped, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${widthPct.value}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: trackColor }]}>
      <Animated.View
        style={[styles.fill, { borderRadius: height / 2, backgroundColor: fillColor }, fillStyle]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden' },
  fill: { height: '100%' },
});
