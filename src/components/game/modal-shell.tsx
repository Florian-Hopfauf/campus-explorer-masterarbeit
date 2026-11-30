import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';

const DEFAULT_BACKDROP_PADDING: ViewStyle = { padding: Spacing.four };

// The backdrop is a sibling behind the card, not its parent: card taps never
// reach it, and screen readers don't fold the card into its "close" label.
export function ModalShell({
  visible,
  onClose,
  children,
  backdropOpacity = 0.4,
  backdropPadding = DEFAULT_BACKDROP_PADDING,
  contentStyle,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  backdropOpacity?: number;
  backdropPadding?: ViewStyle;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  return (
    <Modal
      transparent
      statusBarTranslucent
      animationType="fade"
      visible={visible}
      onRequestClose={onClose}>
      <View
        style={[styles.backdrop, { backgroundColor: `rgba(0,0,0,${backdropOpacity})` }, backdropPadding]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('game.closeDialog')}
        />
        <View style={contentStyle}>{children}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
