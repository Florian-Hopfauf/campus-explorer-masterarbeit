import { StyleSheet, View, type ViewProps } from 'react-native';

import { Depth, Radii, Spacing, Surface } from '@/constants/theme';

// `floating` is for chrome hovering over the map.
export function GameCard({
  surface = 'card',
  floating = false,
  style,
  ...rest
}: ViewProps & { surface?: keyof typeof Surface; floating?: boolean }) {
  return (
    <View
      style={[
        styles.base,
        { backgroundColor: Surface[surface] },
        floating ? Depth.floating : Depth.raised,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.lg,
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
