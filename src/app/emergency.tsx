import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import EmergencyScreen from '@/modules/emergency/emergency-screen';

export default function EmergencyRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('emergency.title') }} />
      <EmergencyScreen />
    </>
  );
}
