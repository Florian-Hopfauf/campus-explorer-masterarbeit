import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ThemedText } from '@/components/themed-text';
import { Palette, Spacing } from '@/constants/theme';
import { cosmeticItems, type CosmeticItem } from '@/data/siggi-cosmetics';
import { EMERGENCY_BUTTON_SIZE } from '@/modules/emergency/emergency-button';
import { useAppLanguage } from '@/i18n/use-app-language';

// Cosmetic unlocked without a level change. Not modal: the screen stays usable.

export function unlockIcon(item: CosmeticItem): string {
  return item.icon || (item.slot === 'shirt' ? '👕' : '✨');
}

export function CosmeticUnlockToast({
  itemIds,
  onDismiss,
}: {
  itemIds: string[];
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const lang = useAppLanguage();

  const items = cosmeticItems.filter((item) => itemIds.includes(item.id));
  const names = items.map((item) => item.name[lang]).join(', ');
  const body = t('profile.cosmeticUnlockBody', { items: names });

  // Screen readers don't notice a card that just appears; say it once.
  useEffect(() => {
    if (!names) return;
    AccessibilityInfo.announceForAccessibility(`${t('profile.cosmeticUnlockTitle')} ${body}`);
  }, [t, names, body]);

  if (items.length === 0) return null;

  return (
    <View
      style={[styles.container, { top: insets.top + TOAST_TOP }]}
      pointerEvents="box-none">
      <Animated.View entering={FadeIn}>
        <GameCard surface="sand" floating style={styles.card}>
          <View style={styles.row}>
            <View style={styles.icons}>
              {items.map((item, i) => (
                <Animated.View key={item.id} entering={ZoomIn.delay(150 + i * 120).springify()}>
                  <ThemedText style={styles.icon}>{unlockIcon(item)}</ThemedText>
                </Animated.View>
              ))}
            </View>
            <View style={styles.text}>
              <ThemedText type="smallBold" style={styles.title}>
                {t('profile.cosmeticUnlockTitle')}
              </ThemedText>
              <ThemedText type="small">{body}</ThemedText>
            </View>
            <ModalCloseButton
              onPress={onDismiss}
              accessibilityLabel={t('profile.cosmeticUnlockClose')}
            />
          </View>
          <GameButton
            variant="ghost"
            size="sm"
            label={t('profile.levelUpGoToWardrobe')}
            onPress={() => {
              onDismiss();
              router.push('/wardrobe');
            }}
            style={styles.action}
          />
        </GameCard>
      </Animated.View>
    </View>
  );
}

// Below the map's emergency button, so it is never covered.
const TOAST_TOP = Spacing.one + EMERGENCY_BUTTON_SIZE + Spacing.two;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    zIndex: 9999,
  },
  card: {
    gap: Spacing.one,
    borderWidth: 2,
    borderColor: Palette.accent,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  icons: {
    flexDirection: 'row',
    gap: Spacing.half,
  },
  icon: {
    fontSize: 28,
    lineHeight: 34,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  title: {
    color: Palette.primary,
  },
  action: {
    alignSelf: 'flex-end',
  },
});
