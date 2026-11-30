import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { IconCircle } from '@/components/game/icon-circle';
import { ThemedText } from '@/components/themed-text';
import { Spacing, UniCorporate } from '@/constants/theme';
import { useAppLanguage } from '@/i18n/use-app-language';

import { formatDistance, formatDuration, type WalkingRoute } from './directions';

// null while loading.
export type RouteState = WalkingRoute | 'error' | 'noLocation' | null;

export function RouteSummaryCard({
  route,
  onCancel,
  onStart,
}: {
  route: RouteState;
  onCancel: () => void;
  // Only offered when the route has maneuver steps.
  onStart?: () => void;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const resolved = route !== null && route !== 'error' && route !== 'noLocation';
  const canStart = resolved && !!route.steps?.length && !!onStart;

  return (
    <GameCard surface="cream" floating style={styles.card}>
      <View style={styles.row}>
        <View style={styles.content}>
          {route === null && (
            <>
              <ActivityIndicator size="small" />
              <ThemedText type="small" themeColor="textSecondary">
                {t('map.route.loading')}
              </ThemedText>
            </>
          )}
          {route === 'error' && (
            <ThemedText type="small" themeColor="textSecondary">
              {t('map.route.error')}
            </ThemedText>
          )}
          {route === 'noLocation' && (
            <ThemedText type="small" themeColor="textSecondary">
              {t('map.route.locationRequired')}
            </ThemedText>
          )}
          {resolved && (
            <ThemedText type="smallBold">
              {formatDistance(route.distanceMeters, lang)} · {formatDuration(route.durationSeconds)}
            </ThemedText>
          )}
        </View>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel={t('map.route.cancel')}
          hitSlop={Spacing.two}
        >
          <IconCircle
            size="sm"
            color={UniCorporate.lightGray}
            icon="close"
            iconColor={UniCorporate.grayBlue}
          />
        </Pressable>
      </View>
      {canStart && (
        <GameButton
          label={t('map.nav.start')}
          icon="navigate"
          onPress={onStart}
          accessibilityLabel={t('map.nav.start')}
        />
      )}
    </GameCard>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    bottom: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
