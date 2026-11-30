import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';
import { Rallye } from '@/data/rallyes';
import { SELF_MEMBER, useRallyeStore } from './rallye-store';
import { useTheme } from '@/hooks/use-theme';
import { useAppLanguage } from '@/i18n/use-app-language';

export interface GroupSetupModalProps {
  visible: boolean;
  rallye: Rallye;
  onClose: () => void;
  // Fires once the rallye actually started (solo or group), before onClose.
  onStarted?: () => void;
}

export function GroupSetupModal({ visible, rallye, onClose, onStarted }: GroupSetupModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const lang = useAppLanguage();

  const { activeRallyeId, startRallye, startGroupRallye } = useRallyeStore();
  const [members, setMembers] = useState<string[]>([]);
  const [newMemberName, setNewMemberName] = useState('');

  const confirmSwitchIfNeeded = (onConfirm: () => void) => {
    if (activeRallyeId && activeRallyeId !== rallye.id) {
      Alert.alert(
        t('profile.switchRallye.title'),
        t('profile.switchRallye.body'),
        [
          { text: t('profile.switchRallye.cancel'), style: 'cancel' },
          { text: t('profile.switchRallye.confirm'), style: 'destructive', onPress: onConfirm },
        ]
      );
      return;
    }
    onConfirm();
  };

  const handleStartSolo = () => {
    confirmSwitchIfNeeded(() => {
      startRallye(rallye.id);
      onStarted?.();
      onClose();
    });
  };

  const handleAddMember = () => {
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    setMembers((prev) => [...prev, trimmed]);
    setNewMemberName('');
  };

  const handleRemoveMember = (index: number) => {
    setMembers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleStartGroup = () => {
    if (members.length < 1) {
      Alert.alert(t('profile.groupSetup.minMembersAlert'));
      return;
    }
    confirmSwitchIfNeeded(() => {
      // The player is the implicit first member, persisted as a sentinel.
      startGroupRallye(rallye.id, [SELF_MEMBER, ...members]);
      onStarted?.();
      onClose();
    });
  };

  return (
    <ModalShell
      visible={visible}
      onClose={onClose}
      backdropOpacity={0.5}
      backdropPadding={styles.backdropPadding}
      contentStyle={styles.modalContainer}>
      <GameCard surface="cream" style={[styles.card, { maxHeight: windowHeight * 0.9 }]}>
        <Pressable
          style={styles.closeButton}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('profile.groupSetup.cancel')}
          hitSlop={Spacing.two}>
          <Ionicons name="close" size={24} color={UniCorporate.grayBlue} />
        </Pressable>

        <View style={styles.header}>
          <ThemedText type="subtitle" style={styles.title}>
            {t('profile.groupSetup.title')}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
            {rallye.title[lang]}
          </ThemedText>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <GameButton
              variant="secondary"
              label={t('profile.groupSetup.soloButton')}
              onPress={handleStartSolo}
              style={styles.button}
            />
          </View>

          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.dividerText}>
              {t('profile.groupSetup.divider')}
            </ThemedText>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.section}>
            <View style={styles.inputContainer}>
              <TextInput
                value={newMemberName}
                onChangeText={setNewMemberName}
                placeholder={t('profile.groupSetup.memberNamePlaceholder')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text }]}
                onSubmitEditing={handleAddMember}
                returnKeyType="done"
              />
              <GameButton
                variant="primary"
                label={t('profile.groupSetup.addMember')}
                onPress={handleAddMember}
                style={styles.addButton}
              />
            </View>

            <View style={styles.memberList}>
              {/* The player is always in the group: shown, not typed in. */}
              <View style={styles.memberRow}>
                <ThemedText type="defaultSemiBold" style={styles.memberName}>
                  {t('profile.groupSetup.youLabel')}
                </ThemedText>
              </View>
              {members.length > 0 &&
                members.map((member, index) => (
                  <View key={`${member}-${index}`} style={styles.memberRow}>
                    <ThemedText type="defaultSemiBold" style={styles.memberName}>
                      {member}
                    </ThemedText>
                    <Pressable
                      onPress={() => handleRemoveMember(index)}
                      style={styles.removeButton}
                      accessibilityRole="button"
                      accessibilityLabel={t('profile.groupSetup.removeMember', { name: member })}
                    >
                      <Ionicons name="close-circle" size={24} color={UniCorporate.grayBlue} />
                    </Pressable>
                  </View>
                ))}
            </View>

            <GameButton
              variant="primary"
              label={t('profile.groupSetup.groupButton')}
              onPress={handleStartGroup}
              style={styles.button}
            />
          </View>
        </ScrollView>
      </GameCard>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  backdropPadding: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 400,
  },
  card: {
    borderRadius: Radii.lg,
    padding: Spacing.four,
    gap: Spacing.two,
    // maxHeight is set inline in points, not '%': a percentage against the
    // auto-height parent doesn't resolve reliably in Yoga.
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  title: {
    textAlign: 'center',
    color: Palette.primary,
  },
  subtitle: {
    textAlign: 'center',
    marginTop: Spacing.one,
  },
  scroll: {
    // flexShrink, not flex: 1: natural size when it fits, scrolls past maxHeight.
    flexShrink: 1,
  },
  scrollContent: {
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.two,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.two,
  },
  dividerLine: {
    flex: 1,
    height: 2,
    backgroundColor: UniCorporate.lightGray,
  },
  dividerText: {
    marginHorizontal: Spacing.two,
  },
  inputContainer: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 48,
    borderWidth: 2,
    borderColor: UniCorporate.grayBlue,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
  },
  addButton: {
    height: 48,
    justifyContent: 'center',
  },
  memberList: {
    gap: Spacing.two,
    marginTop: Spacing.one,
    marginBottom: Spacing.two,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Surface.sand,
    borderRadius: Radii.md,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderWidth: 2,
    borderColor: Palette.accentEdge,
  },
  memberName: {
    flex: 1,
    color: Palette.primary,
  },
  removeButton: {
    padding: Spacing.half,
  },
  button: {
    width: '100%',
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    zIndex: 1,
  },
});
