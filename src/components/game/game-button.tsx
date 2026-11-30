import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Depth, Palette, Radii, Spacing, Surface } from '@/constants/theme';

// primary = game action, secondary = structural, ghost = text button without an edge.
export type GameButtonVariant = 'primary' | 'secondary' | 'ghost';
// 'sm' is for dense action rows.
export type GameButtonSize = 'sm' | 'md';

const VARIANTS: Record<GameButtonVariant, { background: string; edge: string; label: string }> = {
  primary: { background: Palette.game, edge: Palette.gameEdge, label: Surface.card },
  secondary: { background: Palette.primary, edge: Palette.primaryEdge, label: Surface.card },
  ghost: { background: 'transparent', edge: 'transparent', label: Palette.primary },
};

export function GameButton({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  style,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = VARIANTS[variant];
  const hasEdge = variant !== 'ghost';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' && styles.small,
        {
          backgroundColor: colors.background,
          borderBottomColor: colors.edge,
          borderBottomWidth: hasEdge ? (pressed ? Depth.edgePressed : Depth.edge) : 0,
          transform: [
            { translateY: hasEdge && pressed ? Depth.edge - Depth.edgePressed : 0 },
          ],
        },
        disabled && styles.disabled,
        style,
      ]}
      {...rest}>
      {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={colors.label} />}
      <ThemedText
        type={size === 'sm' ? 'smallBold' : 'defaultSemiBold'}
        style={{ color: colors.label }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Radii.md,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.four,
  },
  small: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    gap: Spacing.one,
  },
  disabled: {
    opacity: 0.5,
  },
});
