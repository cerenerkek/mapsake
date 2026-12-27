import 'expo-sqlite/localStorage/install';

import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';

import { colors } from '@/theme';

import { planAnniversaries, type AnniversaryMemory } from './anniversary';

// Yıl dönümü bildirimleri telefonun kendi takvimine kurulur: internet ve sunucu gerekmez,
// uygulama kapalıyken de gelir. Anılar değiştikçe baştan kurulur.

const SETTING_KEY = 'mapsake-anniversary';
const NEARBY_KEY = 'mapsake-nearby';
export const REMINDED_KEY = 'mapsake-nearby-reminded'; // hangi anı ne zaman hatırlatıldı
const PREFIX = 'anniversary-';
export const CHANNEL = 'memories';

Notifications.setNotificationHandler({
  // Uygulama açıkken gelen bildirim de görünsün
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export const remindersOn = () => localStorage.getItem(SETTING_KEY) === 'on';

// Yakınlık ayarı: anahtar değişince konum izleyicisi de haberdar olmalı
const nearbyListeners = new Set<() => void>();

function subscribeNearby(listener: () => void) {
  nearbyListeners.add(listener);
  return () => {
    nearbyListeners.delete(listener);
  };
}

export const useNearbyOn = () =>
  useSyncExternalStore(subscribeNearby, () => localStorage.getItem(NEARBY_KEY) === 'on');

export function setNearbyOn(on: boolean) {
  if (on) localStorage.removeItem(REMINDED_KEY); // yeniden açınca baştan başlasın
  localStorage.setItem(NEARBY_KEY, on ? 'on' : 'off');
  nearbyListeners.forEach((listener) => listener());
}

/** Bildirim izni ister. İzin yoksa false. */
export async function askNotificationPermission() {
  // Android 13+ izin penceresini ancak bir bildirim kanalı varsa gösterir
  if (process.env.EXPO_OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Anı hatırlatmaları',
      importance: AndroidImportance.DEFAULT,
      lightColor: colors.primary,
    });
  }
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

export async function setRemindersOn(db: SQLiteDatabase, ownerId: string, on: boolean) {
  localStorage.setItem(SETTING_KEY, on ? 'on' : 'off');
  await refreshReminders(db, ownerId);
}

const readMemories = (db: SQLiteDatabase, ownerId: string) =>
  db.getAllAsync<AnniversaryMemory>(
    'SELECT id, title, happened_at, is_locked FROM memories WHERE user_id = ? AND deleted_at IS NULL',
    ownerId,
  );

// Kurma işleri sırayla yapılsın; iki yenileme üst üste binip aynı bildirimi iki kez kurmasın
let last: Promise<void> = Promise.resolve();
function inOrder(work: () => Promise<void>) {
  const result = last.then(work);
  last = result.catch(() => {});
  return result;
}

/** Eski yıl dönümü bildirimlerini kaldırır; ayar açıksa güncel anılara göre yeniden kurar. */
export function refreshReminders(db: SQLiteDatabase, ownerId: string) {
  return inOrder(async () => {
    await cancelAll();
    if (!remindersOn()) return;
    const plan = planAnniversaries(await readMemories(db, ownerId), new Date());
    for (const reminder of plan) {
      await Notifications.scheduleNotificationAsync({
        identifier: PREFIX + reminder.key,
        content: contentOf(reminder),
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.date,
          channelId: CHANNEL,
        },
      });
    }
    console.log(`[hatırlatma] ${plan.length} gün kuruldu, ilki: ${plan[0]?.key ?? '-'}`);
  });
}

/** Çıkış yapılınca: başka hesaptayken eski hesabın anıları bildirim olarak gelmesin. */
export const clearReminders = () => inOrder(cancelAll);

type Message = { title: string; body: string; memoryId: string | null };

/** Bildirimi hemen gösterir. */
export async function notifyNow(message: Message) {
  await Notifications.scheduleNotificationAsync({
    content: contentOf(message),
    trigger: process.env.EXPO_OS === 'android' ? { channelId: CHANNEL } : null,
  });
}

function contentOf({ title, body, memoryId }: Message) {
  return { title, body, data: { screen: 'memory', memoryId } };
}

async function cancelAll() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}
