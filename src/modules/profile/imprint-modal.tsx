import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Radii, Spacing } from '@/constants/theme';

export function ImprintModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { height: windowHeight } = useWindowDimensions();

  return (
    <ModalShell visible={visible} onClose={onClose}>
      <GameCard style={[styles.card, { maxHeight: windowHeight * 0.8 }]}>
        <View style={styles.header}>
          <ThemedText type="defaultSemiBold">{t('profile.settings.imprintTitle')}</ThemedText>
          <ModalCloseButton onPress={onClose} accessibilityLabel={t('profile.settings.close')} />
        </View>
        
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <ThemedText type="small">
            {t('profile.settings.imprintContent')}
          </ThemedText>
        </ScrollView>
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
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.one,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.two,
  },
});
