import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { countMemories } from '@/db/memories';
import { getSchemaVersion } from '@/db/migrations';
import { colors, fontSize, spacing } from '@/theme';

// 👤 Profil sekmesi. Gün 6'da giriş ve bulut yedeği gelecek.
export default function ProfileScreen() {
  const db = useSQLiteContext();
  const [dbInfo, setDbInfo] = useState<{ version: number; count: number } | null>(null);

  // Sekmeye her gelindiğinde veritabanı bilgisini yeniden oku (yeni anı eklenmiş olabilir).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([getSchemaVersion(db), countMemories(db)]).then(([version, count]) => {
        if (active) setDbInfo({ version, count });
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  return (
    <View style={styles.container}>
      <EmptyState
        icon="person-outline"
        title="Profil"
        description="Giriş ve bulut yedeği burada olacak."
      />
      {/* Geliştirici bilgisi: veritabanının çalıştığını görmek için */}
      <Text style={styles.devInfo}>
        {dbInfo
          ? `🗄 Veritabanı hazır · şema v${dbInfo.version} · ${dbInfo.count} anı`
          : '🗄 Veritabanı açılıyor…'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  devInfo: {
    textAlign: 'center',
    fontSize: fontSize.caption,
    color: colors.textMuted,
    paddingBottom: spacing.md,
  },
});
