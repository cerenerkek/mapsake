import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MemoryRow } from '@/components/MemoryRow';
import { AlbumNameTakenError, saveAlbum } from '@/db/albums';
import { useOwnerId } from '@/services/auth';
import { useMemories } from '@/services/useMemories';
import { colors, fontSize, radius, spacing } from '@/theme';

// 🧳 Albüm oluşturma ve düzenleme: ad + anı seçimi. Adresteki `name` doluysa o albüm düzenlenir.
export default function EditAlbumScreen() {
  const { name: oldName } = useLocalSearchParams<{ name?: string }>();
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const memories = useMemories();
  const [name, setName] = useState(oldName ?? '');
  // Kullanıcı bir şeye dokunana kadar null: albümün şimdiki anıları seçili sayılır
  const [picked, setPicked] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  const selected =
    picked ?? (oldName ? (memories ?? []).filter((m) => m.album === oldName).map((m) => m.id) : []);
  const title = name.trim();
  const canSave = title !== '' && selected.length > 0 && !saving;

  function toggle(id: string) {
    setPicked(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  async function save() {
    setSaving(true);
    try {
      await saveAlbum(db, ownerId, oldName ?? null, title, selected);
      if (oldName && oldName !== title) {
        // Ad değişti: arkadaki albüm sayfası eski adı arar; listeye dönüp yeni adla aç
        router.dismissTo('/album/list');
        router.push({ pathname: '/album/view', params: { name: title } });
      } else {
        router.back();
      }
    } catch (error) {
      setSaving(false);
      if (error instanceof AlbumNameTakenError) {
        Alert.alert('Bu adda bir albüm var', 'Başka bir ad yaz ya da var olan albümü düzenle.');
        return;
      }
      console.error('[albüm]', error);
      Alert.alert('Albüm kaydedilemedi', 'Tekrar dener misin?');
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
          <Text style={styles.link}>Vazgeç</Text>
        </Pressable>
        <Text style={styles.heading}>{oldName ? 'Albümü düzenle' : 'Yeni albüm'}</Text>
        <Pressable accessibilityRole="button" hitSlop={12} disabled={!canSave} onPress={save}>
          <Text style={[styles.link, styles.save, !canSave && styles.disabled]}>Kaydet</Text>
        </Pressable>
      </View>

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Albüm adı (ör. Ege turu)"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Albüm adı"
        maxLength={40}
        returnKeyType="done"
        style={styles.input}
      />
      <Text style={styles.hint}>
        Gezideki anıları seç{selected.length > 0 ? ` · ${selected.length} seçili` : ''}
      </Text>

      <FlatList
        data={memories ?? []}
        extraData={selected}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const isSelected = selected.includes(item.id);
          const other = item.album && item.album !== oldName ? item.album : null;
          return (
            <View style={styles.row}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={item.title}
                hitSlop={8}
                onPress={() => toggle(item.id)}>
                <Ionicons
                  name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={26}
                  color={isSelected ? colors.primary : colors.textMuted}
                />
              </Pressable>
              <View style={styles.memory}>
                <MemoryRow memory={item} onPress={() => toggle(item.id)} />
                {other && (
                  <Text style={styles.other}>
                    {isSelected ? `"${other}" albümünden buraya taşınacak` : `"${other}" albümünde`}
                  </Text>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          memories ? <Text style={styles.hint}>Önce bir anı ekle.</Text> : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  heading: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  link: { fontSize: fontSize.body, color: colors.textMuted },
  save: { fontWeight: '700', color: colors.primary },
  disabled: { opacity: 0.4 },
  input: {
    marginHorizontal: spacing.md,
    padding: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: fontSize.body,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  hint: { padding: spacing.md, fontSize: fontSize.caption, color: colors.textMuted },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  memory: { flex: 1, gap: 4 },
  other: { fontSize: fontSize.caption, color: colors.textMuted },
});
