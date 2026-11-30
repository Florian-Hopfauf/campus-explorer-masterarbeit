import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, ScrollView, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { COSMETIC_SLOTS } from '@/data/siggi-cosmetics';
import { useAppearance } from './appearance-store';
import { CosmeticSlotRow } from './cosmetic-slot-row';
import { SiggiAvatar } from './siggi-avatar';

const YAW_PER_PX = 0.01;

export function WardrobeScreen() {
  const { t } = useTranslation();
  const { equippedId, equip, progress } = useAppearance();

  // undefined until the first drag: auto-spin until then. The ref gives the
  // once-created gesture callbacks the live angle.
  const [yaw, setYaw] = useState<number | undefined>(undefined);
  const yawRef = useRef(0);
  const yawAtGrant = useRef(0);
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      // Horizontal drags only, so vertical swipes still scroll.
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        yawAtGrant.current = yawRef.current;
      },
      onPanResponderMove: (_, g) => {
        yawRef.current = yawAtGrant.current + g.dx * YAW_PER_PX;
        setYaw(yawRef.current);
      },
    })
  );

  return (
    <View style={styles.container}>
      <View style={styles.preview} {...pan.panHandlers}>
        <SiggiAvatar
          size={340}
          heightMultiplier={0.8}
          cameraFov={35}
          interactive={yaw === undefined}
          yaw={yaw}
          accessibilityLabel={t('siggi.wardrobe.title')}
        />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {COSMETIC_SLOTS.map((slot) => (
          <CosmeticSlotRow
            key={slot}
            slot={slot}
            progress={progress}
            equippedId={equippedId(slot)}
            onSelect={(itemId) => equip(slot, itemId)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingBottom: Spacing.six, gap: Spacing.three, paddingHorizontal: Spacing.three },
  preview: { alignItems: 'center', justifyContent: 'center', marginVertical: Spacing.two },
});
