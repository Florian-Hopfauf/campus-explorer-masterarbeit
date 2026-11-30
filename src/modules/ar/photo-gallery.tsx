import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, Radii, Spacing, UniCorporate } from '@/constants/theme';

import { usePhotoStore } from './photo-store';
import type { CampusPhoto } from './photos';

export function PhotoGalleryModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { photos, deletePhoto, uriFor } = usePhotoStore();
  const [selected, setSelected] = useState<CampusPhoto | null>(null);

  function photoLabel(photo: CampusPhoto): string {
    const date = new Date(photo.takenAt).toLocaleString(i18n.language, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    return t('ar.photoThumbLabel', { date });
  }

  async function handleDelete(photo: CampusPhoto) {
    try {
      await deletePhoto(photo.id);
      setSelected(null);
    } catch (error) {
      // Keep the photo open so deleting can be retried.
      console.warn('[PhotoGallery] Failed to delete photo:', error);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}>
      <ThemedView style={[styles.container, { paddingTop: insets.top + Spacing.three }]}>
        <View style={styles.header}>
          <ThemedText type="subtitle">{t('photos.title')}</ThemedText>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('photos.close')}
            hitSlop={Spacing.two}>
            <Ionicons name="close" size={26} color={Palette.primary} />
          </Pressable>
        </View>

        {photos.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
              {t('photos.empty')}
            </ThemedText>
          </View>
        ) : (
          <FlatList
            data={photos}
            keyExtractor={(p) => p.id}
            numColumns={3}
            contentContainerStyle={styles.grid}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setSelected(item)}
                accessibilityRole="imagebutton"
                accessibilityLabel={photoLabel(item)}
                testID={`photo-thumb-${item.id}`}
                style={styles.thumbWrap}>
                <Image source={{ uri: uriFor(item) }} style={styles.thumb} contentFit="cover" />
              </Pressable>
            )}
          />
        )}
      </ThemedView>

      {/* Same Modal: Modal-in-Modal is unreliable on Android. */}
      {selected !== null && (
        <View style={styles.fullOverlay} testID="photo-full">
          <Image source={{ uri: uriFor(selected) }} style={styles.fullImage} contentFit="contain" />
          <View style={[styles.fullActions, { top: insets.top + Spacing.three }]}>
            <Pressable
              onPress={() => setSelected(null)}
              accessibilityRole="button"
              accessibilityLabel={t('photos.close')}
              style={styles.fullButton}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => handleDelete(selected)}
              accessibilityRole="button"
              accessibilityLabel={t('photos.delete')}
              testID={`photo-delete-${selected.id}`}
              style={styles.fullButton}>
              <Ionicons name="trash" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: Spacing.three },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  emptyText: { textAlign: 'center' },
  grid: { gap: Spacing.one },
  thumbWrap: {
    flex: 1 / 3,
    aspectRatio: 1,
    padding: Spacing.half,
  },
  thumb: {
    flex: 1,
    borderRadius: Radii.sm,
    backgroundColor: UniCorporate.lightGray,
  },
  fullOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
  },
  fullImage: { ...StyleSheet.absoluteFill },
  fullActions: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  fullButton: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
});
