import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '@/theme';

// Kök düzen (root layout): uygulama açılınca ilk çalışan dosya.
// Bir Stack: ekranlar kart gibi üst üste açılır.
//  - "(tabs)": alttaki sekme çubuğunun olduğu ana bölüm
//  - "memory/new": sekmelerin üstüne alttan kayarak açılan "Yeni anı" ekranı
export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="memory/new" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
