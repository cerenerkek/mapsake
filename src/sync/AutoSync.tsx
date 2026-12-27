import { addNetworkStateListener } from 'expo-network';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onLocalEdit } from '@/db/changes';

import { syncNow, useSyncState } from './index';

const EDIT_DELAY = 1_500; // peş peşe değişikliklerde tek yedekleme
const RETRY_DELAY = 60_000; // bağlantı haberi gelmezse dakikada bir yeniden dene

// Otomatik yedekleme. Ekranda bir şey göstermez; şu anlarda yedeklemeyi başlatır:
//   giriş yapınca ya da uygulama açılınca · uygulama öne gelince · anı eklenince, düzenlenince,
//   silinince · internet gelince · bağlantı yüzünden yarım kaldıysa dakikada bir
// Uygulama arka plandayken telefon bu kodu durdurur; öne gelince kaldığı yerden devam eder.
export function AutoSync({ userId }: { userId: string }) {
  const db = useSQLiteContext();
  const sync = useSyncState();

  useEffect(() => {
    const start = () => void syncNow(db, userId);
    let editTimer: ReturnType<typeof setTimeout> | undefined;
    let wasOnline = true;

    start();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
    });
    const network = addNetworkStateListener((state) => {
      const online = !!state.isConnected && state.isInternetReachable !== false;
      if (online && !wasOnline) start();
      wasOnline = online;
    });
    const stopEdits = onLocalEdit(() => {
      clearTimeout(editTimer);
      editTimer = setTimeout(start, EDIT_DELAY);
    });
    return () => {
      clearTimeout(editTimer);
      appState.remove();
      network.remove();
      stopEdits();
    };
  }, [db, userId]);

  // Her başarısız denemede `sync` yenilenir ve sayaç baştan kurulur
  useEffect(() => {
    if (sync.phase !== 'offline') return;
    const timer = setTimeout(() => {
      if (AppState.currentState === 'active') void syncNow(db, userId);
    }, RETRY_DELAY);
    return () => clearTimeout(timer);
  }, [sync, db, userId]);

  return null;
}
