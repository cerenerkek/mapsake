import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { AddMemoryButton } from '@/components/AddMemoryButton';
import { colors } from '@/theme';

// Alttaki sekme çubuğu. Bu klasördeki her dosya bir sekme:
// index = Harita, timeline = Zaman, add = ortadaki ➕, search = Ara, profile = Ben.
// Sekme simgesi. Sekme çubuğu rengi genel bir renk türüyle verir; biz yalnızca
// tema dosyasındaki yazı renklerini kullandığımız için simgeye metin olarak geçiriyoruz.
function TabIcon({
  name,
  size,
  color,
}: {
  name: ComponentProps<typeof Ionicons>['name'];
  size: number;
  color: ColorValue;
}) {
  return <Ionicons name={name} size={size} color={color as string} />;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Harita',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon name={focused ? 'map' : 'map-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="timeline"
        options={{
          title: 'Zaman',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon name={focused ? 'calendar' : 'calendar-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Ekle',
          // Ortadaki yuvarlak buton. Kendi ekranına geçmez, "Yeni anı" ekranını açar.
          tabBarButton: () => <AddMemoryButton />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Ara',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon name={focused ? 'search' : 'search-outline'} size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Ben',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon name={focused ? 'person' : 'person-outline'} size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
