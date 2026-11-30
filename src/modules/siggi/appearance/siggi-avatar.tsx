import { useState } from 'react';
import { Text, View } from 'react-native';

import { AVATAR_PRESETS } from '@/modules/profile/avatar-presets';
import { useProfile } from '@/modules/profile/profile-store';
import { useAppearance } from './appearance-store';
import { SiggiModel } from './siggi-model';

// 3D when GL works, else (and before hydration) a 2D emoji. `size` is the width.

export function SiggiAvatar({
  size,
  heightMultiplier = 1.3,
  cameraFov = 50,
  forceFallback = false,
  interactive = false,
  yaw,
  walking = false,
  accessibilityLabel,
}: {
  size: number;
  heightMultiplier?: number;
  cameraFov?: number;
  forceFallback?: boolean;
  /** Continuous render loop; off = on-demand. */
  interactive?: boolean;
  /** Radians. */
  yaw?: number;
  walking?: boolean;
  /** Omit where the host labels its own control. */
  accessibilityLabel?: string;
}) {
  const { avatar } = useProfile();
  const { equipped, isHydrated } = useAppearance();
  const [glFailed, setGlFailed] = useState(false);

  const useFallback = forceFallback || glFailed || !isHydrated;

  if (useFallback) {
    const emoji =
      avatar.type === 'preset'
        ? (AVATAR_PRESETS.find((p) => p.id === avatar.id)?.emoji ?? '🎓')
        : '🎓';
    return <Text style={{ fontSize: size * 0.7 }}>{emoji}</Text>;
  }

  return (
    <View style={{ width: size, height: size * heightMultiplier }}>
      <SiggiModel
        equipped={equipped}
        interactive={interactive}
        yaw={yaw}
        walking={walking}
        cameraFov={cameraFov}
        accessibilityLabel={accessibilityLabel}
        onGlError={() => setGlFailed(true)}
      />
    </View>
  );
}
