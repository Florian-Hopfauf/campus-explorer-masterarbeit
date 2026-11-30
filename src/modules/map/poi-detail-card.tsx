import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { IconCircle } from '@/components/game/icon-circle';
import { ThemedText } from '@/components/themed-text';
import { Spacing, UniCorporate } from '@/constants/theme';
import type { Poi } from '@/data/campus-pois';
import { useAppLanguage } from '@/i18n/use-app-language';

import { POI_CATEGORY_COLOR } from './poi-presentation';

// 'camera': the step is proven via the AR/photo camera, never a plain check-in.
export type CheckInSlot =
  | { status: 'active'; withinRange: boolean; onCheckIn: () => void }
  | { status: 'camera'; kind: 'photo' | 'catch'; withinRange: boolean; onOpen: () => void }
  | { status: 'completed' };

export type NextStationSlot = {
  task: string;
  distance?: string;
  /** Group rallye: whose turn the next station is. */
  turnName?: string;
  loading: boolean;
  /** A question without a place; it lives in the tours tab. */
  placeless?: boolean;
  onContinue: () => void;
};

// Shared by the POI card and the arrival card. Label and task are separate
// lines because task texts can contain a colon themselves.
export function nextStationTexts(next: NextStationSlot, t: TFunction) {
  return {
    upNextLabel: t('map.nav.upNext'),
    upNext: next.distance ? `${next.task} · ${next.distance}` : next.task,
    turn: next.turnName ? t('map.rallye.turnIndicator', { name: next.turnName }) : undefined,
    label: t(
      next.loading ? 'map.route.loading' : next.placeless ? 'map.nav.nextTask' : 'map.nav.nextStation'
    ),
  };
}

export const CAMERA_ACTION = {
  photo: { labelKey: 'challenges.photoAction', icon: 'camera' },
  catch: { labelKey: 'challenges.catchAction', icon: 'camera' },
} as const;

export function PoiDetailCard({
  poi,
  onClose,
  onRoute,
  checkIn,
  nextStation,
}: {
  poi: Poi;
  onClose: () => void;
  onRoute?: () => void;
  checkIn?: CheckInSlot;
  nextStation?: NextStationSlot;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const next = nextStation && nextStationTexts(nextStation, t);
  const atStationInRange =
    (checkIn?.status === 'active' || checkIn?.status === 'camera') && checkIn.withinRange;

  return (
    <GameCard surface="cream" floating style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <IconCircle
            size="sm"
            color={POI_CATEGORY_COLOR[poi.category]}
            icon="location"
          />
          <View style={styles.titleText}>
            <ThemedText type="smallBold">{poi.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t(`map.category.${poi.category}`)}
            </ThemedText>
          </View>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('map.poiDetail.close')}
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
      <ThemedText>{poi.description[lang]}</ThemedText>
      {poi.openingHours && (
        <ThemedText type="small" themeColor="textSecondary">
          🕐 {t('map.poiDetail.openingHours')}: {poi.openingHours[lang]}
        </ThemedText>
      )}
      {poi.category === 'service' && (
        <ThemedText type="small" themeColor="textSecondary">
          {t('map.poiDetail.serviceHint')}
        </ThemedText>
      )}
      {/* At a station the check-in / next-station button already leads on. */}
      {onRoute && !nextStation && !atStationInRange && (
        <GameButton
          label={t('map.poiDetail.route')}
          variant="secondary"
          icon="navigate"
          onPress={onRoute}
          accessibilityLabel={t('map.poiDetail.route')}
        />
      )}
      {checkIn?.status === 'active' && (
        <GameButton
          label={t(checkIn.withinRange ? 'challenges.checkIn' : 'challenges.checkInTooFar')}
          onPress={checkIn.onCheckIn}
          disabled={!checkIn.withinRange}
          accessibilityLabel={t(
            checkIn.withinRange ? 'challenges.checkIn' : 'challenges.checkInTooFar'
          )}
        />
      )}
      {checkIn?.status === 'camera' && (
        <GameButton
          label={t(checkIn.withinRange ? CAMERA_ACTION[checkIn.kind].labelKey : 'challenges.checkInTooFar')}
          icon={CAMERA_ACTION[checkIn.kind].icon}
          onPress={checkIn.onOpen}
          disabled={!checkIn.withinRange}
          accessibilityLabel={t(
            checkIn.withinRange ? CAMERA_ACTION[checkIn.kind].labelKey : 'challenges.checkInTooFar'
          )}
        />
      )}
      {checkIn?.status === 'completed' && (
        <ThemedText type="small" themeColor="textSecondary">
          {t('challenges.completed')}
        </ThemedText>
      )}
      {nextStation && next && (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {next.upNextLabel}
          </ThemedText>
          <ThemedText type="small">{next.upNext}</ThemedText>
          {next.turn && <ThemedText type="smallBold">{next.turn}</ThemedText>}
          <GameButton
            label={next.label}
            icon={nextStation.placeless ? undefined : 'navigate'}
            onPress={nextStation.onContinue}
            disabled={nextStation.loading}
            accessibilityLabel={next.label}
          />
        </>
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flex: 1,
  },
  titleText: {
    flex: 1,
    gap: Spacing.half,
  },
});
