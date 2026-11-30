import { Ionicons } from '@expo/vector-icons';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { UniCorporate } from '@/constants/theme';

// hitSlop grows the 24 dp icon to a 48 dp touch target without changing layout.
const ICON_SIZE = 24;
const MIN_TOUCH_TARGET = 48;
const HIT_SLOP = (MIN_TOUCH_TARGET - ICON_SIZE) / 2;

export function ModalCloseButton({
  onPress,
  accessibilityLabel,
  style,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={HIT_SLOP}
      style={style}>
      <Ionicons name="close" size={ICON_SIZE} color={UniCorporate.grayBlue} />
    </Pressable>
  );
}
