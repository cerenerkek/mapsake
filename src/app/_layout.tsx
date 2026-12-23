import { Stack } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Alert } from 'react-native';

import { notifyMemoriesChanged } from '@/db/changes';
import { claimUnowned, countUnowned } from '@/db/memories';
import { migrateDbIfNeeded } from '@/db/migrations';
import { AuthProvider, useAuth } from '@/services/auth';
import { isCloudConfigured } from '@/services/supabase';
import { usernameOf } from '@/services/username';
import { colors } from '@/theme';

// Kök düzen (root layout): uygulama açılınca ilk çalışan dosya.
//  - SQLiteProvider: telefondaki "mapsake.db" veritabanını açar, onInit ile şemayı günceller.
//    İçindeki her ekran useSQLiteContext() ile veritabanına ulaşabilir.
//  - AuthProvider: kimin giriş yaptığını bütün ekranlara duyurur (useAuth()).
//  - Stack: ekranlar kart gibi üst üste açılır. Stack.Protected bir kapıdır: `guard` doğru değilse
//    içindeki ekranlar hiç açılmaz. Giriş yapınca harita, çıkış yapınca giriş ekranı kendiliğinden gelir.
//      "(tabs)": alttaki sekme çubuğunun olduğu ana bölüm
//      "memory/new": sekmelerin üstüne alttan kayarak açılan "Yeni anı" ekranı
//      "memory/pick-location": haritadan konum seçme. Tam ekran açılır, çünkü aşağı kaydırınca
//                              kapanan bir pencere haritayı kaydırmakla karışırdı.
//      "memory/[id]": anı detayı; sağdan kayarak açılan normal sayfa ([id] = anının kimliği)
//      "memory/edit/[id]": anıyı düzenleme; "Yeni anı" ile aynı form, alttan açılır
//      "auth": giriş yap / hesap oluştur; giriş yapılmamışsa görünen tek ekran
export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="mapsake.db" onInit={migrateDbIfNeeded}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Screens />
      </AuthProvider>
    </SQLiteProvider>
  );
}

function Screens() {
  const { user } = useAuth();
  useUnownedMemoriesPrompt();
  // Supabase ayarı yapılmamış bir geliştirme kopyasında giriş mümkün değildir; kapıyı açık bırak
  const canEnter = !!user || !isCloudConfigured;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Protected guard={canEnter}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="memory/[id]" />
        <Stack.Screen name="memory/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="memory/edit/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="memory/pick-location" options={{ presentation: 'fullScreenModal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!canEnter}>
        <Stack.Screen name="auth" options={{ animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  );
}

/**
 * Hesaplar gelmeden önce eklenmiş anılar kimseye ait değildir. Giriş yapılınca bir kez sorar:
 * "bu hesaba eklensin mi?" Eklenince artık yalnızca o hesapta görünürler.
 */
function useUnownedMemoriesPrompt() {
  const db = useSQLiteContext();
  const { user } = useAuth();
  const userId = user?.id;
  const username = user ? usernameOf(user) : null;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    countUnowned(db)
      .then((count) => {
        if (!active || count === 0) return;
        Alert.alert(
          `Bu telefonda ${count} anı var`,
          `Henüz bir hesaba ait değiller. ${username} hesabına eklensin mi? Eklersen başka hesaplarda görünmezler.`,
          [
            { text: 'Şimdi değil', style: 'cancel' },
            {
              text: 'Ekle',
              onPress: () =>
                claimUnowned(db, userId)
                  .then(notifyMemoriesChanged)
                  .catch((error) => Alert.alert('Anılar eklenemedi', String(error))),
            },
          ],
        );
      })
      .catch((error) => console.error('[sahipsiz anılar]', error));
    return () => {
      active = false;
    };
  }, [db, userId, username]);
}
