import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

import { Palette, UniCorporate } from '@/constants/theme';
import type { PoiCategory } from '@/data/campus-pois';

// Danger red is reserved for the emergency module.
export const POI_CATEGORY_COLOR: Record<PoiCategory, string> = {
  building: UniCorporate.blue,
  library: Palette.secondary,
  dining: Palette.game,
  service: UniCorporate.grayBlue,
  landmark: Palette.landmark,
  shopping: Palette.shopping,
  culture: Palette.culture,
  nature: UniCorporate.lightGreen,
};

export const POI_CATEGORY_ICON: Record<PoiCategory, ComponentProps<typeof Ionicons>['name']> = {
  building: 'school',
  library: 'book',
  dining: 'restaurant',
  service: 'briefcase',
  landmark: 'library',
  shopping: 'cart',
  culture: 'color-palette',
  nature: 'leaf',
};
