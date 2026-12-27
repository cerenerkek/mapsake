import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { onLocalEdit, onMemoriesChanged } from '@/db/changes';

import { clearReminders, refreshReminders } from './index';

const DELAY = 2_000; // peş peşe değişikliklerde bir kez kur

// Ekranda görünmez. Anılar değiştikçe bildirimleri yeniler; bildirime dokununca ilgili anıyı açar.
export function Reminders({ userId }: { userId: string }) {
  const db = useSQLiteContext();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        refreshReminders(db, userId).catch((error) => console.warn('[hatırlatma]', String(error)));
      }, DELAY);
    };
    refresh();
    const stopEdits = onLocalEdit(refresh);
    const stopChanges = onMemoriesChanged(refresh);
    return () => {
      clearTimeout(timer);
      stopEdits();
      stopChanges();
      clearReminders().catch((error) => console.warn('[hatırlatma]', String(error)));
    };
  }, [db, userId]);

  useEffect(() => {
    const data = response?.notification.request.content.data;
    if (data?.screen !== 'memory') return;
    Notifications.clearLastNotificationResponse(); // aynı dokunuş bir daha ekran açmasın
    if (typeof data.memoryId === 'string') {
      router.push({ pathname: '/memory/[id]', params: { id: data.memoryId } });
    } else {
      router.navigate('/timeline');
    }
  }, [response]);

  return null;
}
