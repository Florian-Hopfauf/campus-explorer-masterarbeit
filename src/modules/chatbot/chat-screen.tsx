import { Link, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { GameCard } from '@/components/game/game-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, Radii, Spacing } from '@/constants/theme';
import { useChatStore } from './chat-store';
import type { ChatMessage } from './llm-service';

// No counter: the input simply stops accepting characters.
export const MAX_INPUT_CHARS = 500;

export default function ChatScreen() {
  const { t } = useTranslation();
  const { messages, isSending, hasError, errorDetail, sendMessage } = useChatStore();
  const insets = useSafeAreaInsets();
  // The keyboard offset must match the real stack header height.
  const headerHeight = useHeaderHeight();

  // A question from the map search is seeded as a draft, not sent, so the user
  // can fix it first. Route params are synchronous, so seeding useState is safe.
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [draft, setDraft] = useState(q ?? '');

  const handleSend = () => {
    const text = draft.trim();
    if (!text || isSending) return;
    setDraft('');
    void sendMessage(text).then((ok) => {
      // Failed: hand the question back for a retry, unless the user already
      // started typing something new.
      if (!ok) setDraft((current) => current || text);
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}>
      <FlatList
        data={messages}
        keyExtractor={(_, index) => String(index)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <ChatBubble message={item} />}
        ListEmptyComponent={<ThemedText type="small">{t('chatbot.intro')}</ThemedText>}
      />
      {isSending && <ThemedText type="small">{t('chatbot.thinking')}</ThemedText>}
      {hasError && (
        <GameCard style={styles.errorCard}>
          <ThemedText type="small">{t('chatbot.fallbackError')}</ThemedText>
          <Link href="/contacts">
            <ThemedText type="linkPrimary">{t('chatbot.fallbackLink')}</ThemedText>
          </Link>
          {/* Dev-only (null in production); raw API text, so not translated. */}
          {errorDetail && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.errorDetail}>
              DEV: {errorDetail}
            </ThemedText>
          )}
        </GameCard>
      )}
      <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder={t('chatbot.inputPlaceholder')}
          maxLength={MAX_INPUT_CHARS}
          onSubmitEditing={handleSend}
          returnKeyType="send"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chatbot.send')}
          onPress={handleSend}
          style={styles.sendButton}>
          <Ionicons name="send" size={20} color="#FFFFFF" style={{ marginLeft: 3 }} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';
  return (
    <ThemedView
      type={isUser ? 'backgroundSelected' : 'backgroundElement'}
      style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleModel]}>
      <ThemedText type="small">{message.text}</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: Spacing.three, gap: Spacing.two },
  bubble: { padding: Spacing.two, borderRadius: Radii.md, maxWidth: '85%' },
  bubbleUser: { alignSelf: 'flex-end' },
  bubbleModel: { alignSelf: 'flex-start' },
  errorCard: { margin: Spacing.three, gap: Spacing.one },
  errorDetail: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  inputRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E1E6',
  },
  sendButton: {
    backgroundColor: Palette.primary,
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
