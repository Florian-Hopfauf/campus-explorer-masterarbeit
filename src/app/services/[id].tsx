import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, ScrollView, View, Pressable, Linking, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, Radii, Spacing } from '@/constants/theme';
import { campusPois } from '@/data/campus-pois';
import { resolveServiceHours, services } from '@/data/services';
import { useAppLanguage } from '@/i18n/use-app-language';

export default function ServiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const lang = useAppLanguage();

  const service = services.find((s) => s.id === id);

  if (!service) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText type="default">{t('contacts.notFound')}</ThemedText>
      </ThemedView>
    );
  }

  // One hours source only: the service's own, else the linked POI's.
  const hours = resolveServiceHours(service, campusPois);

  return (
    <>
      <Stack.Screen options={{ title: service.name }} />
      <ThemedView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          
          <ThemedView type="backgroundElement" style={styles.card}>
            <View style={styles.header}>
              <View style={styles.iconCircle}>
                <Ionicons name="information" size={24} color={Palette.primary} />
              </View>
              <View style={styles.headerText}>
                <ThemedText type="subtitle">{service.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {service.responsibility[lang]}
                </ThemedText>
              </View>
            </View>
          </ThemedView>

          {(service.address || hours || service.details) && (
            <ThemedView type="backgroundElement" style={styles.card}>
              {service.address && (
                <View style={styles.infoRow}>
                  <Ionicons name="location" size={20} color={Palette.primary} style={styles.rowIcon} />
                  <View style={styles.rowContent}>
                    <ThemedText type="smallBold">{t('contacts.addressLabel')}</ThemedText>
                    <ThemedText type="small">{service.address}</ThemedText>
                  </View>
                </View>
              )}

              {hours && (
                <View style={styles.infoRow}>
                  <Ionicons name="time" size={20} color={Palette.primary} style={styles.rowIcon} />
                  <View style={styles.rowContent}>
                    <ThemedText type="smallBold">{t('contacts.hoursLabel')}</ThemedText>
                    <ThemedText type="small">{hours[lang]}</ThemedText>
                  </View>
                </View>
              )}

              {service.details && (
                <View style={styles.infoRow}>
                  <Ionicons name="document-text" size={20} color={Palette.primary} style={styles.rowIcon} />
                  <View style={styles.rowContent}>
                    <ThemedText type="smallBold">{t('contacts.detailsLabel')}</ThemedText>
                    <ThemedText type="small">{service.details[lang]}</ThemedText>
                  </View>
                </View>
              )}
            </ThemedView>
          )}

          <ThemedView type="backgroundElement" style={[styles.card, styles.actionsCard]}>
            {!service.phone && !service.email && !service.website && (
              <ThemedText type="small">{t('contacts.contactPending')}</ThemedText>
            )}

            {service.phone && (
              <Pressable
                accessibilityRole="button"
                style={styles.actionButton}
                onPress={() =>
                  Linking.openURL(`tel:${service.phone}`).catch(() => {
                    Alert.alert(t('contacts.callFailed', { number: service.phone }));
                  })
                }>
                <Ionicons name="call" size={20} color="#FFFFFF" />
                <ThemedText type="smallBold" style={styles.actionLabel}>
                  {t('contacts.call', { number: service.phone })}
                </ThemedText>
              </Pressable>
            )}

            {service.email && (
              <Pressable
                accessibilityRole="button"
                style={styles.actionButton}
                onPress={() =>
                  Linking.openURL(`mailto:${service.email}`).catch(() => {
                    Alert.alert(t('contacts.emailFailed', { email: service.email }));
                  })
                }>
                <Ionicons name="mail" size={20} color="#FFFFFF" />
                <ThemedText type="smallBold" style={styles.actionLabel}>
                  {t('contacts.email')}
                </ThemedText>
              </Pressable>
            )}

            {service.website && (
              <Pressable
                accessibilityRole="link"
                style={styles.actionButton}
                onPress={() =>
                  Linking.openURL(service.website!).catch(() => {
                    Alert.alert(t('contacts.websiteFailed', { url: service.website }));
                  })
                }>
                <Ionicons name="globe" size={20} color="#FFFFFF" />
                <ThemedText type="smallBold" style={styles.actionLabel}>
                  {t('contacts.website')}
                </ThemedText>
              </Pressable>
            )}

            {service.poiId && (
              <Pressable
                accessibilityRole="button"
                style={[styles.actionButton, styles.mapButton]}
                onPress={() =>
                  // navTs forces a re-focus even if this POI is already focused.
                  router.push(
                    `/?focusPoiId=${service.poiId}&routeTo=false&navTs=${Date.now()}`
                  )
                }>
                <Ionicons name="map" size={20} color="#FFFFFF" />
                <ThemedText type="smallBold" style={styles.actionLabel}>
                  {t('contacts.showOnMap')}
                </ThemedText>
              </Pressable>
            )}
          </ThemedView>

        </ScrollView>
      </ThemedView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  card: { padding: Spacing.three, borderRadius: Radii.md, gap: Spacing.four },
  actionsCard: { gap: Spacing.three },
  
  header: { flexDirection: 'row', gap: Spacing.three, alignItems: 'center' },
  headerText: { flex: 1, gap: Spacing.one },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  infoRow: { flexDirection: 'row', gap: Spacing.three },
  rowIcon: { marginTop: 2 },
  rowContent: { flex: 1, gap: Spacing.one },
  
  actionButton: {
    flexDirection: 'row',
    backgroundColor: Palette.primary,
    borderRadius: Radii.md,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  mapButton: {
    backgroundColor: Palette.game,
  },
  actionLabel: { color: '#FFFFFF' },
});
