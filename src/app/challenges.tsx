import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import ChallengesScreen from '@/modules/challenges/challenges-screen';

export default function ChallengesRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('challenges.title') }} />
      <ChallengesScreen />
    </>
  );
}
