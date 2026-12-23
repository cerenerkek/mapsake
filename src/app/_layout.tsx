import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { migrateDbIfNeeded } from '@/db/migrations';
import { colors } from '@/theme';

// Kök düzen (root layout): uygulama açılınca ilk çalışan dosya.
//  - SQLiteProvider: telefondaki "mapsake.db" veritabanını açar, onInit ile şemayı günceller.
//    İçindeki her ekran useSQLiteContext() ile veritabanına ulaşabilir.
//  - Stack: ekranlar kart gibi üst üste açılır.
//      "(tabs)": alttaki sekme çubuğunun olduğu ana bölüm
//      "memory/new": sekmelerin üstüne alttan kayarak açılan "Yeni anı" ekranı
//      "memory/pick-location": haritadan konum seçme. Tam ekran açılır, çünkü aşağı kaydırınca
//                              kapanan bir pencere haritayı kaydırmakla karışırdı.
//      "memory/[id]": anı detayı; sağdan kayarak açılan normal sayfa ([id] = anının kimliği)
//      "memory/edit/[id]": anıyı düzenleme; "Yeni anı" ile aynı form, alttan açılır
export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="mapsake.db" onInit={migrateDbIfNeeded}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="memory/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="memory/edit/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="memory/pick-location" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
    </SQLiteProvider>
  );
}
