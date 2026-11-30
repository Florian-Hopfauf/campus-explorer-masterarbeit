import { Ionicons } from '@expo/vector-icons';

import type { ManeuverStep } from './route-steps';

// Deliberately coarse: left/right/straight/uturn/arrive only.
export function maneuverIconName(step: Pick<ManeuverStep, 'type' | 'modifier'>): keyof typeof Ionicons.glyphMap {
  if (step.type === 'arrive') {
    return 'flag';
  }
  if (step.type === 'depart') {
    return 'navigate';
  }
  const modifier = step.modifier ?? '';
  if (modifier.includes('uturn')) {
    return 'arrow-undo';
  }
  if (modifier.includes('left')) {
    return 'arrow-back';
  }
  if (modifier.includes('right')) {
    return 'arrow-forward';
  }
  return 'arrow-up';
}

export function ManeuverIcon({
  step,
  size = 32,
  color = '#FFFFFF',
}: {
  step: Pick<ManeuverStep, 'type' | 'modifier'>;
  size?: number;
  color?: string;
}) {
  return <Ionicons name={maneuverIconName(step)} size={size} color={color} />;
}
