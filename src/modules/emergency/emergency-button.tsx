import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { Palette } from '@/constants/theme';

// Shown on the map view only: safety is not a menu item.
export function EmergencyButton() {
  const { t } = useTranslation();
  return (
    <Link href="/emergency" asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('emergency.buttonLabel')}
        hitSlop={8}
        style={styles.button}>
        <Ionicons name="call" size={20} color="#FFFFFF" />
      </Pressable>
    </Link>
  );
}

// Exported so floating content around the button can compute clearance.
export const EMERGENCY_BUTTON_SIZE = 40;

const styles = StyleSheet.create({
  button: {
    backgroundColor: Palette.danger,
    borderRadius: EMERGENCY_BUTTON_SIZE / 2,
    width: EMERGENCY_BUTTON_SIZE,
    height: EMERGENCY_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
});
