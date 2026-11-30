import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Motion, Palette, Radii, Spacing, Surface } from '@/constants/theme';

import { GameButton } from './game-button';
import { GameCard } from './game-card';

// Star ring bursts once on mount; plain reanimated views, no particle library.
const STAR_COUNT = 8;
const STAR_DISTANCE = 70;

function BurstStar({ index }: { index: number }) {
  const distance = useSharedValue(0);
  const opacity = useSharedValue(1);
  const angle = (index / STAR_COUNT) * Math.PI * 2;

  useEffect(() => {
    distance.value = withTiming(STAR_DISTANCE, { duration: Motion.celebrate.duration });
    opacity.value = withDelay(
      Motion.celebrate.duration - 200,
      withTiming(0, { duration: 200 })
    );
  }, [distance, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: Math.cos(angle) * distance.value },
      { translateY: Math.sin(angle) * distance.value },
    ],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.star, style]}>
      <ThemedText style={styles.starGlyph}>⭐</ThemedText>
    </Animated.View>
  );
}

export function CelebrationCard({
  title,
  body,
  points,
  header,
  primaryAction,
  secondaryAction,
}: {
  title: string;
  body?: string;
  points?: number;
  /** Slot above the title. */
  header?: ReactNode;
  primaryAction?: { label: string; onPress: () => void; disabled?: boolean };
  secondaryAction?: { label: string; onPress: () => void };
}) {
  return (
    <GameCard surface="cream" floating style={styles.card}>
      <View style={styles.burst} pointerEvents="none">
        {Array.from({ length: STAR_COUNT }, (_, i) => (
          <BurstStar key={i} index={i} />
        ))}
      </View>
      {header}
      <ThemedText type="subtitle" style={styles.title}>
        {title}
      </ThemedText>
      {body && (
        <ThemedText type="small" style={styles.body}>
          {body}
        </ThemedText>
      )}
      {typeof points === 'number' && (
        <View style={styles.pointsChip}>
          <ThemedText type="defaultSemiBold" style={styles.pointsText}>
            {`+${points} ⭐`}
          </ThemedText>
        </View>
      )}
      {primaryAction && (
        <GameButton
          label={primaryAction.label}
          onPress={primaryAction.onPress}
          disabled={primaryAction.disabled}
          style={styles.action}
        />
      )}
      {secondaryAction && (
        <GameButton
          label={secondaryAction.label}
          onPress={secondaryAction.onPress}
          variant="ghost"
          style={styles.action}
        />
      )}
    </GameCard>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    borderRadius: Radii.xl,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  burst: {
    position: 'absolute',
    top: Spacing.five,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  star: {
    position: 'absolute',
  },
  starGlyph: {
    fontSize: 18,
  },
  title: {
    color: Palette.primary,
    textAlign: 'center',
  },
  body: {
    textAlign: 'center',
  },
  pointsChip: {
    backgroundColor: Surface.sand,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radii.pill,
  },
  pointsText: {
    color: Palette.gameDark,
  },
  action: {
    alignSelf: 'stretch',
  },
});
