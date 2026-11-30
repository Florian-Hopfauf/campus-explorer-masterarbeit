// Settings section: file a problem note, export or clear the field-test log.
import { useState } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GameButton } from '@/components/game/game-button';
import { ThemedText } from '@/components/themed-text';
import { Radii, Spacing, UniCorporate } from '@/constants/theme';

import {
  FIELD_LOG_ENABLED,
  clearFieldLog,
  exportFieldLog,
  fieldLogCounts,
  fieldLogNote,
} from './field-log';

export function FieldLogSection() {
  if (!FIELD_LOG_ENABLED) return null;
  return <Section />;
}

function Section() {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [counts, setCounts] = useState(fieldLogCounts);
  const [busy, setBusy] = useState(false);

  const saveNote = () => {
    const text = note.trim();
    if (!text) return;
    fieldLogNote(text);
    setNote('');
    setCounts(fieldLogCounts());
    Alert.alert(t('profile.settings.fieldLog.savedTitle'), t('profile.settings.fieldLog.savedBody'));
  };

  const runExport = async () => {
    setBusy(true);
    try {
      const name = await exportFieldLog();
      if (name) {
        Alert.alert(t('profile.settings.fieldLog.exportedTitle'), name);
      } else {
        // Android 11+ refuses the Downloads root in the folder picker.
        Alert.alert(
          t('profile.settings.fieldLog.exportCancelledTitle'),
          t('profile.settings.fieldLog.exportCancelledBody')
        );
      }
    } catch (error) {
      Alert.alert(t('profile.settings.fieldLog.exportFailed'), String(error));
    } finally {
      setBusy(false);
      setCounts(fieldLogCounts());
    }
  };

  const confirmClear = () => {
    Alert.alert(t('profile.settings.fieldLog.clearTitle'), t('profile.settings.fieldLog.clearBody'), [
      { text: t('profile.settings.resetConfirmCancel'), style: 'cancel' },
      {
        text: t('profile.settings.fieldLog.clear'),
        style: 'destructive',
        onPress: async () => {
          await clearFieldLog();
          setCounts(fieldLogCounts());
        },
      },
    ]);
  };

  return (
    <View style={styles.section}>
      <ThemedText type="small" themeColor="textSecondary">
        {t('profile.settings.fieldLog.title', counts)}
      </ThemedText>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={t('profile.settings.fieldLog.placeholder')}
        placeholderTextColor={UniCorporate.grayBlue}
        multiline
        style={styles.input}
        accessibilityLabel={t('profile.settings.fieldLog.placeholder')}
      />
      <GameButton
        label={t('profile.settings.fieldLog.report')}
        onPress={saveNote}
        disabled={!note.trim()}
        accessibilityLabel={t('profile.settings.fieldLog.report')}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <GameButton
            variant="ghost"
            label={t('profile.settings.fieldLog.export')}
            onPress={runExport}
            disabled={busy}
            accessibilityLabel={t('profile.settings.fieldLog.export')}
          />
        </View>
        <View style={styles.flex}>
          <GameButton
            variant="ghost"
            label={t('profile.settings.fieldLog.clear')}
            onPress={confirmClear}
            disabled={busy}
            accessibilityLabel={t('profile.settings.fieldLog.clear')}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: UniCorporate.lightGray,
  },
  input: {
    minHeight: 64,
    borderWidth: 1,
    borderColor: UniCorporate.lightGray,
    borderRadius: Radii.sm,
    padding: Spacing.two,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
