import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Palette, Radii } from '@/constants/theme';

const SIZES = { sm: 32, md: 48, lg: 64 } as const;
const GLYPH_SIZES = { sm: 16, md: 22, lg: 28 } as const;

export function IconCircle({
  size = 'md',
  color,
  icon,
  emoji,
  iconColor = Palette.onColor,
}: {
  size?: keyof typeof SIZES;
  color: string;
  icon?: keyof typeof Ionicons.glyphMap;
  emoji?: string;
  iconColor?: string;
}) {
  const diameter = SIZES[size];
  return (
    <View
      style={{
        width: diameter,
        height: diameter,
        borderRadius: Radii.pill,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {icon ? (
        <Ionicons name={icon} size={GLYPH_SIZES[size]} color={iconColor} />
      ) : (
        <ThemedText style={{ fontSize: GLYPH_SIZES[size] }}>{emoji}</ThemedText>
      )}
    </View>
  );
}
