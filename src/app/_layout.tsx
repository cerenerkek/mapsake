import { Stack } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Alert } from 'react-native';

import { notifyMemoriesChanged } from '@/db/changes';
import { claimUnowned, countUnowned } from '@/db/memories';
import { migrateDbIfNeeded } from '@/db/migrations';
import { NearbyWatcher } from '@/reminders/NearbyWatcher';
import { Reminders } from '@/reminders/Reminders';
import { AuthProvider, useAuth } from '@/services/auth';
import { isCloudConfigured } from '@/services/supabase';
import { usernameOf } from '@/services/username';
import { AutoSync } from '@/sync/AutoSync';
import { colors } from '@/theme';

// Geliştirirken "yeni telefon" denemesi için .env.local'e EXPO_PUBLIC_DB_NAME=deneme.db yazılabilir:
// uygulama boş bir veritabanıyla açılır, asıl anılara dokunulmaz. Satır silinince eski hâline döner.
const DB_NAME = (__DEV__ && process.env.EXPO_PUBLIC_DB_NAME) || 'mapsake.db';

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
//      "memory/share/[id]": anıdan paylaşım kartı (tek görsel) hazırlama
//      "album/…": seyahat albümleri: liste, rota haritalı albüm sayfası, oluşturma/düzenleme
//      "auth": giriş yap / hesap oluştur; giriş yapılmamışsa görünen tek ekran
export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={migrateDbIfNeeded}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Screens />
        <Background />
      </AuthProvider>
    </SQLiteProvider>
  );
}

/** Ekranda görünmeyen işler: otomatik yedekleme, hatırlatmalar ve sahipsiz anı sorusu. */
function Background() {
  const { user } = useAuth();
  useUnownedMemoriesPrompt();
  if (!user || !isCloudConfigured) return null;
  return (
    <>
      <AutoSync userId={user.id} />
      <Reminders userId={user.id} />
      <NearbyWatcher userId={user.id} />
    </>
  );
}

function Screens() {
  const { user } = useAuth();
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
        <Stack.Screen name="memory/share/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="album/list" />
        <Stack.Screen name="album/view" />
        <Stack.Screen name="album/edit" options={{ presentation: 'modal' }} />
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
