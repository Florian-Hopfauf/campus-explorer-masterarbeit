import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { BackHandler, View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  Easing,
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useProfile } from '@/modules/profile/profile-store';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';
import { rallyes } from '@/data/rallyes';
import { computeLevel } from '@/modules/profile/levels';
import { cosmeticsUnlockedBetween } from '@/modules/profile/reward-notifications';
import { ThemedText } from '@/components/themed-text';
import { GameButton } from '@/components/game/game-button';
import { Palette, Radii, Spacing, Surface } from '@/constants/theme';
import { GameCard } from '@/components/game/game-card';
import { CosmeticUnlockToast, unlockIcon } from '@/components/game/cosmetic-unlock-toast';
import { POINTS_BURST_DURATION_MS } from '@/components/game/points-burst';
import { useAppLanguage } from '@/i18n/use-app-language';

function Rays() {
  const rotation = useSharedValue(0);
  
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 10000, easing: Easing.linear }),
      -1,
      false
    );
  }, [rotation]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ rotate: `${rotation.value}deg` }],
    };
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.raysContainer, animatedStyle]}>
      <ThemedText style={{ fontSize: 400, opacity: 0.2 }}>☀️</ThemedText>
    </Animated.View>
  );
}

const CONFETTI_EMOJI = ['⭐', '🎉', '✨', '🎊'];
const CONFETTI_COUNT = 12;

// Plain reanimated values instead of a particle library.
function ConfettiParticle({ index }: { index: number }) {
  const progress = useSharedValue(0);
  const angle = (index / CONFETTI_COUNT) * Math.PI * 2;
  const distance = 70 + (index % 3) * 25;
  const emoji = CONFETTI_EMOJI[index % CONFETTI_EMOJI.length];

  useEffect(() => {
    progress.value = withDelay(
      index * 25,
      withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) })
    );
  }, [progress, index]);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateX: Math.cos(angle) * distance * progress.value },
      { translateY: Math.sin(angle) * distance * progress.value - progress.value * 30 },
      { scale: 1 - progress.value * 0.3 },
      { rotate: `${progress.value * 160}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.confettiParticle, style]}>
      <ThemedText style={styles.confettiEmoji}>{emoji}</ThemedText>
    </Animated.View>
  );
}

function ConfettiBurst() {
  return (
    <View style={styles.confettiContainer} pointerEvents="none">
      {Array.from({ length: CONFETTI_COUNT }, (_, i) => (
        <ConfettiParticle key={i} index={i} />
      ))}
    </View>
  );
}

function PulsingBadge({ children }: { children: React.ReactNode }) {
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = withDelay(
      700,
      withRepeat(
        withSequence(
          withTiming(1.08, { duration: 450, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 450, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        false
      )
    );
  }, [scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return <Animated.View style={style}>{children}</Animated.View>;
}

// Level-up overlay, or CosmeticUnlockToast for an unlock without a level change.
// Both wait for the reward's PointsBurst to finish.
export function GlobalLevelUpOverlay() {
  const { levelUpNotification, dismissLevelUp, cosmeticUnlockNotification, dismissCosmeticUnlock } =
    useProfile();
  const { completedRallyes, acknowledgedRallyes } = useRallyeStore();
  // The rallye completion card comes first. Only rallyes still in the data
  // count, else a stale persisted id would hold every level-up back.
  const rallyeCardPending = completedRallyes.some(
    (id) => !acknowledgedRallyes.includes(id) && rallyes.some((r) => r.id === id)
  );
  const hasNotification =
    (levelUpNotification !== null || cosmeticUnlockNotification !== null) && !rallyeCardPending;
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (hasNotification) {
      const timer = setTimeout(() => setShow(true), POINTS_BURST_DURATION_MS);
      return () => clearTimeout(timer);
    } else {
      setShow(false);
    }
  }, [hasNotification]);

  if (!show) return null;
  if (levelUpNotification) {
    return <LevelUpOverlay notification={levelUpNotification} onDismiss={dismissLevelUp} />;
  }
  if (cosmeticUnlockNotification) {
    return (
      <CosmeticUnlockToast
        itemIds={cosmeticUnlockNotification.itemIds}
        onDismiss={dismissCosmeticUnlock}
      />
    );
  }
  return null;
}

function LevelUpOverlay({
  notification,
  onDismiss,
}: {
  notification: { oldPoints: number; newPoints: number };
  onDismiss: () => void;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useAppLanguage();

  // Not an RN Modal, so the hardware back button is wired by hand.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismiss();
      return true;
    });
    return () => subscription.remove();
  }, [onDismiss]);

  const { oldPoints, newPoints } = notification;
  const newLevelInfo = computeLevel(newPoints);
  const newlyUnlocked = cosmeticsUnlockedBetween(oldPoints, newPoints);

  return (
    <View style={styles.overlay} pointerEvents="box-none" accessibilityViewIsModal>
      <Animated.View style={styles.backdrop} entering={FadeIn} pointerEvents="auto" />
      <Animated.View style={styles.content} entering={ZoomIn.springify().damping(12).stiffness(100)} pointerEvents="box-none">
        <Rays />
        
        <GameCard surface="sand" floating style={styles.card}>
          <ConfettiBurst />
          <PulsingBadge>
            <View style={styles.badgeContainer}>
              <ThemedText style={styles.badge}>🏆</ThemedText>
              <View style={styles.levelNumberBadge}>
                <ThemedText type="smallBold" style={styles.levelNumberText}>
                  {newLevelInfo.level}
                </ThemedText>
              </View>
            </View>
          </PulsingBadge>

          <ThemedText type="subtitle" style={styles.title}>
            {t('profile.levelUpTitle')}
          </ThemedText>
          
          <ThemedText type="default" style={styles.body}>
            {t('profile.levelUpBody', { title: newLevelInfo.title[lang] })}
          </ThemedText>

          {newlyUnlocked.length > 0 && (
            <View style={styles.unlocksContainer}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {t('profile.levelUpUnlocked')}
              </ThemedText>
              <View style={styles.unlocksList}>
                {newlyUnlocked.map((item, i) => (
                  <Animated.View
                    key={item.id}
                    entering={ZoomIn.delay(300 + i * 120).springify().damping(14)}
                    style={styles.unlockItem}>
                    <ThemedText style={styles.unlockIcon}>{unlockIcon(item)}</ThemedText>
                    <ThemedText type="smallBold">{item.name[lang]}</ThemedText>
                    <View style={styles.newTag}>
                      <ThemedText type="small" style={styles.newTagText}>
                        {t('profile.levelUpNewTag')}
                      </ThemedText>
                    </View>
                  </Animated.View>
                ))}
              </View>
            </View>
          )}

          {newlyUnlocked.length > 0 && (
            <GameButton
              label={t('profile.levelUpGoToWardrobe')}
              variant="ghost"
              onPress={() => {
                onDismiss();
                router.push('/wardrobe');
              }}
              style={styles.button}
            />
          )}

          <GameButton
            label={t('profile.levelUpContinue')}
            onPress={onDismiss}
            style={styles.button}
          />
        </GameCard>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  backdrop: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  content: {
    width: '85%',
    maxWidth: 400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  raysContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: -1,
  },
  card: {
    padding: Spacing.four,
    alignItems: 'center',
    width: '100%',
    gap: Spacing.three,
    borderRadius: Radii.xl,
  },
  badgeContainer: {
    position: 'relative',
    marginBottom: Spacing.two,
  },
  badge: {
    fontSize: 80,
    lineHeight: 88,
  },
  levelNumberBadge: {
    position: 'absolute',
    bottom: -5,
    right: -10,
    backgroundColor: Palette.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Surface.sand,
  },
  levelNumberText: {
    color: Surface.card,
  },
  title: {
    color: Palette.primary,
    textAlign: 'center',
  },
  body: {
    textAlign: 'center',
    marginBottom: Spacing.two,
  },
  unlocksContainer: {
    backgroundColor: Surface.cream,
    padding: Spacing.three,
    borderRadius: Radii.md,
    width: '100%',
    gap: Spacing.two,
  },
  unlocksList: {
    gap: Spacing.two,
  },
  unlockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: Surface.sand,
    padding: Spacing.two,
    borderRadius: Radii.sm,
  },
  unlockIcon: {
    fontSize: 20,
  },
  newTag: {
    marginLeft: 'auto',
    backgroundColor: Palette.accent,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  newTagText: {
    color: Surface.card,
  },
  confettiContainer: {
    position: 'absolute',
    top: 40,
    alignSelf: 'center',
    width: 1,
    height: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  confettiParticle: {
    position: 'absolute',
  },
  confettiEmoji: {
    fontSize: 22,
  },
  button: {
    width: '100%',
    marginTop: Spacing.two,
  }
});
