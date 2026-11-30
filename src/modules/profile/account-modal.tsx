import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useProfile } from '@/modules/profile/profile-store';

// Fits full names without wrapping the profile header.
const NAME_MAX_LENGTH = 40;

export function AccountModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const profile = useProfile();
  
  const [localName, setLocalName] = useState(profile.name ?? '');

  useEffect(() => {
    if (visible) {
      setLocalName(profile.name ?? '');
    }
  }, [visible, profile.name]);

  const handleSave = () => {
    const trimmed = localName.trim();
    profile.setName(trimmed || null);
    onClose();
  };

  return (
    <ModalShell visible={visible} onClose={onClose}>
      <GameCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText type="defaultSemiBold">{t('profile.settings.accountTitle')}</ThemedText>
          <ModalCloseButton onPress={onClose} accessibilityLabel={t('profile.settings.close')} />
        </View>

        <TextInput
          value={localName}
          onChangeText={setLocalName}
          placeholder={t('profile.settings.namePlaceholder')}
          placeholderTextColor={theme.textSecondary}
          style={[styles.input, { color: theme.text }]}
          maxLength={NAME_MAX_LENGTH}
          returnKeyType="done"
          onSubmitEditing={handleSave}
        />

        <GameButton
          variant="primary"
          label={t('profile.settings.save')}
          onPress={handleSave}
          style={styles.saveButton}
        />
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
  input: {
    height: 48,
    borderWidth: 2,
    borderColor: UniCorporate.grayBlue,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
    backgroundColor: Surface.card,
    marginBottom: Spacing.two,
  },
  saveButton: {
    marginTop: Spacing.one,
  },
});
