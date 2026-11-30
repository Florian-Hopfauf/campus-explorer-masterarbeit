import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Depth, Palette, Surface, UniCorporate } from '@/constants/theme';

// No header: the map is full-screen and the tab bar labels the screen.
export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Palette.primary,
        tabBarInactiveTintColor: UniCorporate.grayBlue,
        tabBarStyle: {
          backgroundColor: Surface.card,
          borderTopWidth: 0,
          ...Depth.floating,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('map.title'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'map' : 'map-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="tours"
        options={{
          title: t('tours.title'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'flag' : 'flag-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('profile.title'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
