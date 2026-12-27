import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackupCard } from '@/components/BackupCard';
import { ProfileHeader } from '@/components/ProfileHeader';
import { ReminderCards } from '@/components/ReminderCards';
import { onMemoriesChanged } from '@/db/changes';
import { countMemories, countUnsynced, type SyncCounts } from '@/db/memories';
import { signOut, useAuth, useOwnerId } from '@/services/auth';
import { syncNow } from '@/sync';
import { colors, fontSize, radius, spacing } from '@/theme';

// 👤 Ben sekmesi: profil fotoğrafı, kullanıcı adı, çıkış, Anılarım, albümler, bulut yedeği ve hatırlatmalar.
export default function ProfileScreen() {
  const db = useSQLiteContext();
  const { user } = useAuth();
  const ownerId = useOwnerId();
  const [count, setCount] = useState<number | null>(null);
  const [unsynced, setUnsynced] = useState<SyncCounts | null>(null);

  // Sekmeye her gelindiğinde sayıyı yeniden oku (yeni anı eklenmiş olabilir)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const read = () =>
        Promise.all([countMemories(db, ownerId), countUnsynced(db, ownerId)])
          .then(([total, waiting]) => {
            if (!active) return;
            setCount(total);
            setUnsynced(waiting);
          })
          .catch((error) => console.error('[ben]', error));
      read();
      const stopListening = onMemoriesChanged(read);
      return () => {
        active = false;
        stopListening();
      };
    }, [db, ownerId]),
  );

  function handleSignOut() {
    Alert.alert('Çıkış yapılsın mı?', 'Anıların silinmez; tekrar giriş yapınca yine burada olur.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkış yap',
        style: 'destructive',
        onPress: () =>
          signOut().catch((error) =>
            Alert.alert('Çıkış yapılamadı', error instanceof Error ? error.message : String(error)),
          ),
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {user && <ProfileHeader key={user.id} user={user} onSignOut={handleSignOut} />}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/timeline')}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <Ionicons name="images-outline" size={24} color={colors.primary} />
          <Text style={styles.cardTitle}>Anılarım</Text>
          <Text style={styles.count}>{count ?? '…'}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/album/list')}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <Ionicons name="airplane-outline" size={24} color={colors.primary} />
          <Text style={styles.cardTitle}>Seyahat albümleri</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        {user && <BackupCard counts={unsynced} onBackup={() => syncNow(db, user.id)} />}
        {user && <ReminderCards userId={user.id} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: { gap: spacing.md, paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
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
  cardTitle: { flex: 1, fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  count: { fontSize: fontSize.title, fontWeight: '300', color: colors.text },
  pressed: { opacity: 0.6 },
});
