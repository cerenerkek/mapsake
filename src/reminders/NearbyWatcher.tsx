import * as Location from 'expo-location';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { notifyNow, REMINDED_KEY, useNearbyOn } from './index';
import { findNearby, nearbyMessage, type NearbyMemory, type Reminded } from './nearby';

// Ekranda görünmez. Uygulama açıkken konumu izler, bir anının yakınına gelince bildirim gönderir.
// Arka planda izlemez: Expo Go buna izin vermez, "her zaman konum" izni de istemiyoruz.
export function NearbyWatcher({ userId }: { userId: string }) {
  const db = useSQLiteContext();
  const on = useNearbyOn();

  useEffect(() => {
    if (!on) return;
    let watcher: Location.LocationSubscription | null = null;
    let session = 0; // her başlatma/durdurmada artar; geç kalan sonuçlar yok sayılır
    let checking = false;

    async function check({ coords }: Location.LocationObject, mine: number) {
      if (checking || mine !== session) return;
      checking = true;
      try {
        const memories = await db.getAllAsync<NearbyMemory>(
          `SELECT id, title, happened_at, is_locked, latitude, longitude FROM memories
           WHERE user_id = ? AND deleted_at IS NULL AND latitude IS NOT NULL AND longitude IS NOT NULL`,
          userId,
        );
        const now = Date.now();
        const reminded = readReminded();
        const found = findNearby(memories, coords, reminded, now);
        if (found.length === 0 || mine !== session) return;
        await notifyNow(nearbyMessage(found));
        for (const { id } of found) reminded[id] = now;
        localStorage.setItem(REMINDED_KEY, JSON.stringify(reminded));
        console.log(`[yakınlık] ${found.length} anı hatırlatıldı`);
      } catch (error) {
        console.warn('[yakınlık]', String(error));
      } finally {
        checking = false;
      }
    }

    function stop() {
      session++;
      watcher?.remove();
      watcher = null;
    }

    async function start() {
      stop();
      const mine = session;
      try {
        const { granted } = await Location.getForegroundPermissionsAsync();
        if (!granted || mine !== session) return;
        const next = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 50 }, // 50 metrede bir bak
          (position) => void check(position, mine),
        );
        if (mine === session) watcher = next;
        else next.remove(); // beklerken kapatıldı
      } catch (error) {
        console.warn('[yakınlık]', String(error));
      }
    }

    void start();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !watcher) void start();
      else if (state === 'background') stop(); // pil harcamasın
    });
    return () => {
      appState.remove();
      stop();
    };
  }, [on, db, userId]);

  return null;
}

function readReminded(): Reminded {
  try {
    return JSON.parse(localStorage.getItem(REMINDED_KEY) ?? '{}') as Reminded;
  } catch {
    return {};
  }
}
