import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { WardrobeScreen } from '@/modules/siggi/appearance/wardrobe-screen';

export default function WardrobeRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('siggi.wardrobe.title'), headerShown: true }} />
      <WardrobeScreen />
    </>
  );
}
