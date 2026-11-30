import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';
import { setLanguage, type AppLanguage } from '@/i18n';
import { useChallengeStore } from '@/modules/challenges/challenge-store';
import { FieldLogSection } from '@/modules/fieldlog/field-log-section';
import { useProfile } from '@/modules/profile/profile-store';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';
import { useAppearance } from '@/modules/siggi/appearance/appearance-store';
import { useFigureStore } from '@/modules/siggi/figure-store';
import { useAppLanguage } from '@/i18n/use-app-language';

export function SettingsModal({
  visible,
  onClose,
  onOpenAccount,
  onOpenImprint,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenAccount: () => void;
  onOpenImprint: () => void;
}) {
  const { t } = useTranslation();
  const lang: AppLanguage = useAppLanguage();

  const profile = useProfile();
  const rallye = useRallyeStore();
  const challenges = useChallengeStore();
  const figures = useFigureStore();
  const appearance = useAppearance();

  const handleResetProgress = () => {
    Alert.alert(
      t('profile.settings.resetConfirmTitle'),
      t('profile.settings.resetConfirmBody'),
      [
        { text: t('profile.settings.resetConfirmCancel'), style: 'cancel' },
        {
          text: t('profile.settings.resetConfirmConfirm'),
          style: 'destructive',
          onPress: () => {
            profile.reset();
            rallye.reset();
            challenges.reset();
            figures.reset();
            appearance.resetEquipped();
          },
        },
      ]
    );
  };

  return (
    <ModalShell visible={visible} onClose={onClose}>
      <GameCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText type="defaultSemiBold">{t('profile.settings.title')}</ThemedText>
          <ModalCloseButton onPress={onClose} accessibilityLabel={t('profile.settings.close')} />
        </View>

        <Pressable onPress={onOpenAccount} accessibilityRole="button" style={styles.row}>
          <Ionicons name="person-circle-outline" size={22} color={Palette.primary} />
          <ThemedText style={styles.rowLabel}>{t('profile.settings.manageAccount')}</ThemedText>
          <Ionicons name="chevron-forward" size={18} color={UniCorporate.grayBlue} />
        </Pressable>

        <Pressable onPress={onOpenImprint} accessibilityRole="button" style={styles.row}>
          <Ionicons name="information-circle-outline" size={22} color={Palette.primary} />
          <ThemedText style={styles.rowLabel}>{t('profile.settings.imprint')}</ThemedText>
          <Ionicons name="chevron-forward" size={18} color={UniCorporate.grayBlue} />
        </Pressable>

        <ThemedText type="small" themeColor="textSecondary" style={styles.languageLabel}>
          {t('profile.settings.languageLabel')}
        </ThemedText>
        <View style={styles.segmentedControl}>
          {(['de', 'en'] as const).map((option) => (
            <Pressable
              key={option}
              onPress={() => setLanguage(option)}
              accessibilityRole="button"
              accessibilityState={{ selected: lang === option }}
              style={[styles.segment, lang === option && styles.segmentActive]}>
              <ThemedText
                type="small"
                style={lang === option ? styles.segmentTextActive : undefined}>
                {t(`profile.settings.${option === 'de' ? 'german' : 'english'}`)}
              </ThemedText>
            </Pressable>
          ))}
        </View>

        {/* Demo and validation tools. */}
        <ThemedText type="small" themeColor="textSecondary" style={styles.languageLabel}>
          {t('profile.settings.demoTools')}
        </ThemedText>
        <View style={styles.switchRow}>
          <ThemedText style={styles.rowLabel}>{t('profile.settings.unlockAllOutfits')}</ThemedText>
          <Switch
            value={appearance.unlockAll}
            onValueChange={appearance.setUnlockAll}
            accessibilityLabel={t('profile.settings.unlockAllOutfits')}
          />
        </View>
        <GameButton
          variant="ghost"
          label={t('profile.settings.resetProgress')}
          onPress={handleResetProgress}
          accessibilityLabel={t('profile.settings.resetProgress')}
        />

        <FieldLogSection />
      </GameCard>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: Radii.lg,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.one,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: UniCorporate.lightGray,
    borderRadius: Radii.sm,
    padding: 2,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderRadius: Radii.sm - 2,
  },
  segmentActive: {
    backgroundColor: Palette.game,
  },
  segmentTextActive: {
    color: Surface.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: UniCorporate.lightGray,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  rowLabel: {
    flex: 1,
  },
  languageLabel: {
    marginTop: Spacing.two,
  },
});
