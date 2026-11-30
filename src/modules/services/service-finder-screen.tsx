import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radii, Spacing } from '@/constants/theme';
import { campusPois } from '@/data/campus-pois';
import { resolveServiceHours, services } from '@/data/services';
import { useAppLanguage } from '@/i18n/use-app-language';

export default function ServiceFinderScreen() {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ThemedView style={styles.container}>
      {/* Without this the fifth card runs off the bottom of the screen. */}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
        <ThemedText type="small">{t('contacts.intro')}</ThemedText>
        {services.map((service) => {
          // One hours source only: the service's own, else the linked POI's.
          const hours = resolveServiceHours(service, campusPois);

          return (
            <Pressable
              key={service.id}
              accessibilityRole="button"
              accessibilityLabel={t('contacts.openDetails', { name: service.name })}
              onPress={() =>
                router.push({ pathname: '/services/[id]', params: { id: service.id } })
              }>
              <ThemedView type="backgroundElement" style={styles.card}>
                <ThemedText type="subtitle">{service.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {service.responsibility[lang]}
                </ThemedText>
                <ThemedText type="small">
                  {hours ? t('contacts.hours', { hours: hours[lang] }) : t('contacts.hoursPending')}
                </ThemedText>
              </ThemedView>
            </Pressable>
          );
        })}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  // Padding lives in the content, so it scrolls with the cards.
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  card: { padding: Spacing.three, borderRadius: Radii.md, gap: Spacing.two },
});
