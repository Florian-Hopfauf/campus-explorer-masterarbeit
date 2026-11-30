import { useTranslation } from 'react-i18next';
import { Alert, Linking, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, Radii, Spacing } from '@/constants/theme';

type EmergencyContact = {
  id: string;
  labelKey: string;
  number: string;
  /** true = dummy number until a verified one exists; the screen says so. */
  placeholder?: boolean;
};

// Campus entry first; its number is a placeholder.
const CONTACTS: EmergencyContact[] = [
  { id: 'campus', labelKey: 'emergency.campusSecurity', number: '0000 000-0000', placeholder: true },
  { id: 'rescue', labelKey: 'emergency.rescue', number: '112' },
  { id: 'police', labelKey: 'emergency.police', number: '110' },
];

export default function EmergencyScreen() {
  const { t } = useTranslation();

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="small">{t('emergency.intro')}</ThemedText>
      {CONTACTS.map((contact) => (
        <ThemedView key={contact.id} type="backgroundElement" style={styles.card}>
          <ThemedText type="subtitle">{t(contact.labelKey)}</ThemedText>
          <Pressable
            accessibilityRole="button"
            style={styles.callButton}
            onPress={() =>
              // Never fail silently: without a tel: handler, show the number.
              Linking.openURL(`tel:${contact.number.replace(/[^\d+]/g, '')}`).catch(() => {
                Alert.alert(
                  t('emergency.callFailed', { number: contact.number })
                );
              })
            }>
            <ThemedText type="smallBold" style={styles.callLabel}>
              {t('emergency.call', { number: contact.number })}
            </ThemedText>
          </Pressable>
          {contact.placeholder && (
            <ThemedText type="small">{t('emergency.campusSecurityPending')}</ThemedText>
          )}
        </ThemedView>
      ))}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.three, gap: Spacing.three },
  card: { padding: Spacing.three, borderRadius: Radii.md, gap: Spacing.two },
  callButton: {
    backgroundColor: Palette.danger,
    borderRadius: Radii.pill,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  callLabel: { color: '#FFFFFF' },
});
