import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { ProgressBar } from '@/components/game/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Depth, Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';
import { challenges } from '@/data/challenges';
import { siggiFigures } from '@/data/siggi-figures';
import { useChallengeStore } from '@/modules/challenges/challenge-store';
import { useFigureStore } from '@/modules/siggi/figure-store';
import { SiggiCollectionModal } from '@/modules/siggi/collection/siggi-collection-modal';
import { SiggiCollectionRow } from '@/modules/siggi/collection/siggi-collection-row';
import { usePhotoStore } from '@/modules/ar/photo-store';
import { PhotoGalleryModal } from '@/modules/ar/photo-gallery';

import { AccountModal } from './account-modal';
import { AvatarPickerModal } from './avatar-picker-modal';
import { AVATAR_PRESETS } from './avatar-presets';
import { BadgeDetailModal } from './badge-detail-modal';
import type { Badge, BadgeState } from './badges';
import { computeBadges } from './badges';
import { BadgeGalleryModal } from './badge-gallery-modal';
import { ImprintModal } from './imprint-modal';
import { LevelListModal } from './level-list-modal';
import { computeLevel } from './levels';
import { useProfile } from './profile-store';
import { SettingsModal } from './settings-modal';
import { rallyes as rallyesData } from '@/data/rallyes';
import { rallyeProgress } from '@/modules/rallyes/rallye-progress';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';
import { useAppLanguage } from '@/i18n/use-app-language';

// This tab has no header, so the content clears the status bar itself.
const CONTENT_TOP = Spacing.three;

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { name, points, avatar, setAvatar } = useProfile();
  const { statusFor } = useChallengeStore();
  const { collectedFigureIds } = useFigureStore();
  const { photos } = usePhotoStore();
  const insets = useSafeAreaInsets();

  const lang = useAppLanguage();

  const completedChallengeIds = challenges
    .filter((c) => statusFor(c.id) === 'completed')
    .map((c) => c.id);

  const router = useRouter();
  const { activeRallyeId, completedRallyes, completedGroupRallyes } = useRallyeStore();

  const levelInfo = computeLevel(points);
  const progressText = levelInfo.isMaxLevel
    ? t('profile.maxLevelReached', { current: points })
    : t('profile.progressToNext', { current: points, next: levelInfo.nextLevelPoints });
  // One state for strip, gallery and detail modal, so they never disagree.
  const badgeState: BadgeState = {
    completedChallengeIds,
    completedRallyes,
    completedGroupRallyes,
    points,
    collectedFigureIds,
  };
  const badges = computeBadges(badgeState);

  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
  const [levelModalOpen, setLevelModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  // null = closed; figureId set = opened on that figure.
  const [figureCollection, setFigureCollection] = useState<{ figureId: string | null } | null>(null);
  const [photoGalleryOpen, setPhotoGalleryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [imprintOpen, setImprintOpen] = useState(false);

  const avatarPreset =
    avatar.type === 'preset' ? AVATAR_PRESETS.find((p) => p.id === avatar.id) : undefined;

  // Only rallyes already engaged with; the tours tab lists the rest.
  const trackedRallyes = rallyesData.filter(
    (r) => r.id === activeRallyeId || completedRallyes.includes(r.id)
  );

  const displayName = name || t('profile.guestName');

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + CONTENT_TOP, paddingBottom: insets.bottom + Spacing.six },
        ]}>
        {/* Header and progress */}
        <GameCard surface="cream">
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => setAvatarModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('profile.avatarPicker.title')}
              style={styles.avatarLarge}>
              {avatar.type === 'photo' ? (
                <Image source={{ uri: avatar.uri }} style={styles.avatarPhoto} />
              ) : (
                <Text style={styles.avatarEmoji}>{avatarPreset?.emoji ?? '🎓'}</Text>
              )}
            </Pressable>
            <View style={styles.headerDetails}>
              <ThemedText type="defaultSemiBold">{displayName}</ThemedText>

              <Pressable
                onPress={() => setLevelModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('profile.levelList.title')}
                style={styles.levelRow}>
                <View style={styles.levelTitleGroup}>
                  <ThemedText type="smallBold" style={{ color: Palette.gameDark }}>
                    {levelInfo.title[lang]}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('profile.level', { level: levelInfo.level })}
                  </ThemedText>
                </View>
                <View style={styles.pointsChip}>
                  <ThemedText style={{ fontSize: 13 }}>⭐</ThemedText>
                  <ThemedText type="smallBold" style={styles.pointsChipText}>
                    {points}
                  </ThemedText>
                </View>
              </Pressable>

              <ProgressBar progress={levelInfo.progress} accessibilityLabel={progressText} />
              <ThemedText type="small" themeColor="textSecondary">
                {progressText}
              </ThemedText>
            </View>
          </View>
          <GameButton
            variant="secondary"
            size="sm"
            icon="shirt"
            label={t('siggi.wardrobe.open')}
            accessibilityLabel={t('siggi.wardrobe.open')}
            onPress={() => router.push('/wardrobe')}
            style={styles.wardrobeButton}
          />
        </GameCard>

        {/* Badges */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText type="defaultSemiBold">{t('profile.badgesHeading')}</ThemedText>
            <Pressable
              onPress={() => setGalleryOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('profile.badgeGallery.title')}
              hitSlop={Spacing.two}>
              <ThemedText type="small" style={styles.sectionAction}>
                {t('profile.badgesViewAll')}
              </ThemedText>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.badgeScroll}>
            {badges.map((badge) => (
              <BadgeItem
                key={badge.id}
                badge={badge}
                lang={lang}
                t={t}
                onPress={() => setSelectedBadge(badge)}
              />
            ))}
          </ScrollView>
        </View>

        {/* Siggi collection */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText type="defaultSemiBold">{t('profile.figuresHeading')}</ThemedText>
            {/* Labelled with its target: "View all" alone is ambiguous to screen readers. */}
            <Pressable
              onPress={() => setFigureCollection({ figureId: null })}
              accessibilityRole="button"
              accessibilityLabel={t('siggi.collection.title')}
              hitSlop={Spacing.two}>
              <ThemedText type="small" style={styles.sectionAction}>
                {t('profile.figuresViewAll')}
              </ThemedText>
            </Pressable>
          </View>
          <SiggiCollectionRow
            figures={siggiFigures}
            collectedIds={collectedFigureIds}
            lang={lang}
            t={t}
            onSelectFigure={(figure) => setFigureCollection({ figureId: figure.id })}
          />
        </View>

        {/* Rallye progress */}
        <View style={styles.section}>
          <ThemedText type="defaultSemiBold">{t('profile.rallyesHeading')}</ThemedText>
          {trackedRallyes.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('profile.rallyeProgressEmpty')}
            </ThemedText>
          ) : (
            trackedRallyes.map((rallye) => {
              const progress = rallyeProgress(rallye, (id) => statusFor(id) === 'completed');
              const label = t('profile.rallyeProgress', {
                current: progress.completed,
                total: progress.total,
              });
              return (
                <Pressable
                  key={rallye.id}
                  onPress={() => router.push({ pathname: '/tours', params: { rallyeId: rallye.id, navTs: String(Date.now()) } })}
                  accessibilityRole="button"
                  accessibilityLabel={t('profile.rallyeProgressA11y', {
                    title: rallye.title[lang],
                    progress: label,
                  })}
                  style={styles.rallyeProgressRow}>
                  <View style={styles.rallyeProgressText}>
                    <ThemedText type="smallBold">{rallye.title[lang]}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {label}
                    </ThemedText>
                  </View>
                  <ProgressBar
                    progress={progress.total === 0 ? 0 : progress.completed / progress.total}
                    accessibilityLabel={label}
                  />
                  <ThemedText type="small" style={styles.rallyeProgressLink}>
                    {t('profile.rallyeProgressLink')}
                  </ThemedText>
                </Pressable>
              );
            })
          )}
        </View>

        <Pressable
          onPress={() => setPhotoGalleryOpen(true)}
          accessibilityRole="button"
          style={styles.row}>
          <Ionicons name="images" size={22} color={Palette.primary} />
          <ThemedText style={styles.rowLabel}>{t('profile.photosRow')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {photos.length}
          </ThemedText>
          <Ionicons name="chevron-forward" size={18} color={UniCorporate.grayBlue} />
        </Pressable>

        <Link href="/contacts" asChild>
          <Pressable accessibilityRole="button" style={styles.row}>
            <Ionicons name="people" size={22} color={Palette.primary} />
            <ThemedText style={styles.rowLabel}>{t('profile.contactsRow')}</ThemedText>
            <Ionicons name="chevron-forward" size={18} color={UniCorporate.grayBlue} />
          </Pressable>
        </Link>

        <Pressable
          onPress={() => setSettingsOpen(true)}
          accessibilityRole="button"
          style={styles.row}>
          <Ionicons name="settings-outline" size={22} color={Palette.primary} />
          <ThemedText style={styles.rowLabel}>{t('profile.settingsRow')}</ThemedText>
          <Ionicons name="chevron-forward" size={18} color={UniCorporate.grayBlue} />
        </Pressable>
      </ScrollView>

      <BadgeDetailModal
        badge={selectedBadge}
        state={badgeState}
        lang={lang}
        t={t}
        onClose={() => setSelectedBadge(null)}
      />
      {/* Gallery closes before the detail modal opens: no nested Modals. */}
      <BadgeGalleryModal
        visible={galleryOpen}
        badges={badges}
        lang={lang}
        t={t}
        onSelect={(badge) => {
          setGalleryOpen(false);
          setSelectedBadge(badge);
        }}
        onClose={() => setGalleryOpen(false)}
      />
      <LevelListModal
        visible={levelModalOpen}
        currentLevel={levelInfo.level}
        lang={lang}
        t={t}
        onClose={() => setLevelModalOpen(false)}
      />
      <AvatarPickerModal
        visible={avatarModalOpen}
        selectedPresetId={avatar.type === 'preset' ? avatar.id : undefined}
        onSelectPreset={setAvatar}
        t={t}
        onClose={() => setAvatarModalOpen(false)}
      />
      <PhotoGalleryModal
        visible={photoGalleryOpen}
        onClose={() => setPhotoGalleryOpen(false)}
      />
      <SettingsModal 
        visible={settingsOpen} 
        onClose={() => setSettingsOpen(false)} 
        onOpenAccount={() => {
          setSettingsOpen(false);
          setAccountOpen(true);
        }}
        onOpenImprint={() => {
          setSettingsOpen(false);
          setImprintOpen(true);
        }}
      />
      <AccountModal 
        visible={accountOpen} 
        onClose={() => setAccountOpen(false)} 
      />
      <ImprintModal
        visible={imprintOpen}
        onClose={() => setImprintOpen(false)}
      />
      {figureCollection && (
        <SiggiCollectionModal
          visible
          figures={siggiFigures}
          collectedIds={collectedFigureIds}
          lang={lang}
          t={t}
          initialFigureId={figureCollection.figureId}
          onClose={() => setFigureCollection(null)}
        />
      )}
    </ThemedView>
  );
}

function BadgeItem({
  badge,
  lang,
  t,
  onPress,
}: {
  badge: Badge;
  lang: 'de' | 'en';
  t: (key: string) => string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={styles.badgeTile}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${badge.title[lang]}, ${
        badge.earned ? t('profile.badgeEarned') : t('profile.badgeLocked')
      }`}>
      <View style={[styles.badgeMedal, badge.earned ? styles.badgeMedalEarned : styles.badgeMedalLocked]}>
        <Text style={styles.badgeIcon}>{badge.icon}</Text>
        {!badge.earned && (
          <View style={styles.badgeLockOverlay}>
            <Ionicons name="lock-closed" size={16} color={Surface.card} />
          </View>
        )}
      </View>
      <ThemedText type="small" style={styles.badgeTitle} numberOfLines={2}>
        {badge.title[lang]}
      </ThemedText>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={[styles.badgeStatus, badge.earned && { color: Palette.success }]}>
        {badge.earned ? t('profile.badgeEarned') : t('profile.badgeLocked')}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.five },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four },
  wardrobeButton: { marginTop: Spacing.three, alignSelf: 'center' },
  avatarLarge: {
    width: 80,
    height: 80,
    borderRadius: Radii.pill,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Palette.accent,
    overflow: 'hidden',
  },
  avatarEmoji: {
    fontSize: 36,
  },
  avatarPhoto: {
    width: '100%',
    height: '100%',
  },
  headerDetails: { flex: 1, gap: Spacing.one },
  section: { gap: Spacing.two },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  levelTitleGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  pointsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    backgroundColor: Surface.sand,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  pointsChipText: {
    color: Palette.gameDark,
  },
  badgeScroll: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.one,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.one,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionAction: {
    color: Palette.primary,
  },
  rallyeProgressRow: {
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
  rallyeProgressText: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rallyeProgressLink: {
    color: Palette.primary,
  },
  badgeTile: {
    width: 84,
    alignItems: 'center',
    gap: Spacing.half,
  },
  badgeMedal: {
    width: 64,
    height: 64,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  badgeMedalEarned: {
    backgroundColor: Surface.sand,
    borderColor: Palette.accent,
    ...Depth.raised,
    shadowColor: Palette.accent,
    shadowOpacity: 0.4,
  },
  badgeMedalLocked: {
    backgroundColor: UniCorporate.lightGray,
    borderColor: UniCorporate.lightGray,
  },
  badgeLockOverlay: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: Radii.pill,
    backgroundColor: UniCorporate.grayBlue,
    borderWidth: 2,
    borderColor: Surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIcon: {
    fontSize: 28,
  },
  badgeTitle: {
    textAlign: 'center',
  },
  badgeStatus: {
    textAlign: 'center',
    fontSize: 11,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: UniCorporate.lightGray,
  },
  rowLabel: { flex: 1 },
});
