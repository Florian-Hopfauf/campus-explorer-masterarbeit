import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import ServiceFinderScreen from '@/modules/services/service-finder-screen';

export default function ContactsRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('contacts.title') }} />
      <ServiceFinderScreen />
    </>
  );
}
