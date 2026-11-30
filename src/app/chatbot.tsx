import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import ChatScreen from '@/modules/chatbot/chat-screen';

export default function ChatbotRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('chatbot.title') }} />
      <ChatScreen />
    </>
  );
}
