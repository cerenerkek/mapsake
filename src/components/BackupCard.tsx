import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { SyncCounts } from '@/db/memories';
import { useSyncState } from '@/sync';
import { colors, fontSize, radius, spacing } from '@/theme';

type Props = { counts: SyncCounts | null; onBackup: () => void };

// Ben sekmesindeki yedek kartı: anılar bulutta mı, kaç tanesi bekliyor?
export function BackupCard({ counts, onBackup }: Props) {
  const sync = useSyncState();
  const syncing = sync.phase === 'syncing' || sync.phase === 'downloading';
  const waiting = counts ? counts.pending + counts.error : 0;
  const done = counts !== null && waiting === 0 && !syncing;

  let text = 'Kontrol ediliyor…';
  if (sync.phase === 'syncing') {
    text = sync.total > 0 ? `Yedekleniyor… ${sync.done}/${sync.total}` : 'Yedekleniyor…';
  } else if (sync.phase === 'downloading') {
    text = `Anıların indiriliyor… ${sync.done}/${sync.total}`;
  } else if (done && sync.phase === 'failed') {
    text = 'Bazı anılar indirilemedi, sonra yeniden denenecek';
  } else if (done) {
    text = 'Her şey yedeklendi';
  } else if (counts) {
    text = `${waiting} değişiklik yedeklenmeyi bekliyor`;
    if (sync.phase === 'offline') text += ' · internet yok';
    else if (sync.phase === 'failed' || counts.error > 0) text += ' · yüklenemeyen var, tekrar dene';
  }

  return (
    <View style={styles.card}>
      <Ionicons
        name={done && sync.phase !== 'failed' ? 'cloud-done-outline' : 'cloud-upload-outline'}
        size={24}
        color={done && sync.phase !== 'failed' ? '#3A8F5C' : colors.primary}
      />
      <View style={styles.texts}>
        <Text style={styles.title}>Bulut yedeği</Text>
        <Text style={styles.status}>{text}</Text>
      </View>
      {syncing ? (
        <ActivityIndicator color={colors.primary} />
      ) : waiting > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={onBackup}
          hitSlop={8}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Text style={styles.buttonText}>Şimdi yedekle</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  status: { fontSize: fontSize.caption, lineHeight: 18, color: colors.textMuted },
  button: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  buttonText: { fontSize: fontSize.caption, fontWeight: '700', color: colors.surface },
  pressed: { opacity: 0.6 },
});
