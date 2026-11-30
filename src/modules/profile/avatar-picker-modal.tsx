import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface } from '@/constants/theme';

import { persistAvatarPhoto } from './avatar-file';
import { AVATAR_PRESETS } from './avatar-presets';
import type { AvatarState } from './profile-store';

// The system photo picker needs no media-library permission.
export function AvatarPickerModal({
  visible,
  selectedPresetId,
  onSelectPreset,
  t,
  onClose,
}: {
  visible: boolean;
  /** Unset when the avatar is a photo. */
  selectedPresetId?: string;
  onSelectPreset: (avatar: AvatarState) => void;
  t: (key: string) => string;
  onClose: () => void;
}) {
  async function handlePickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const pickedUri = result.assets[0].uri;
      let uri = pickedUri;
      try {
        uri = await persistAvatarPhoto(pickedUri);
      } catch (error) {
        // The cache URI works for now; the store falls back once it's gone.
        console.warn('[AvatarPickerModal] Failed to copy avatar photo:', error);
      }
      onSelectPreset({ type: 'photo', uri });
      onClose();
    }
  }
  return (
    <ModalShell visible={visible} onClose={onClose}>
      <GameCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText type="defaultSemiBold">{t('profile.avatarPicker.title')}</ThemedText>
          <ModalCloseButton onPress={onClose} accessibilityLabel={t('profile.avatarPicker.close')} />
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={styles.heading}>
          {t('profile.avatarPicker.presetsHeading')}
        </ThemedText>

        <View style={styles.grid}>
          {AVATAR_PRESETS.map((preset) => {
            const selected = preset.id === selectedPresetId;
            return (
              <Pressable
                key={preset.id}
                onPress={() => {
                  onSelectPreset({ type: 'preset', id: preset.id });
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={t(`profile.avatarPicker.presets.${preset.id}`)}
                accessibilityState={{ selected }}
                style={[styles.presetTile, selected && styles.presetTileSelected]}>
                <Text style={styles.presetEmoji}>{preset.emoji}</Text>
              </Pressable>
            );
          })}
        </View>

        <GameButton
          variant="secondary"
          label={t('profile.avatarPicker.photoButton')}
          onPress={handlePickPhoto}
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
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.one,
  },
  heading: { textAlign: 'center', marginTop: Spacing.one },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
    marginVertical: Spacing.two,
  },
  presetTile: {
    width: 60,
    height: 60,
    borderRadius: Radii.pill,
    backgroundColor: Surface.sand,
    alignItems: 'center',
    justifyContent: 'center',
    // Transparent border on every tile so selection doesn't shift the grid.
    borderWidth: 3,
    borderColor: 'transparent',
  },
  presetTileSelected: {
    borderColor: Palette.accent,
  },
  presetEmoji: { fontSize: 28 },
});
