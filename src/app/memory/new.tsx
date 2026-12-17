import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

// ➕ Yeni anı ekranı. Sekmelerin üstüne alttan kayarak açılır (modal).
// Fotoğraf seçme ve form Gün 2'de buraya gelecek.
export default function NewMemoryScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Vazgeç</Text>
        </Pressable>
        <Text style={styles.title}>Yeni anı</Text>
        {/* Başlığın tam ortada durması için sağda boş bir kutu */}
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.body}>
        <Text style={styles.hint}>Fotoğraf ve anı formu Gün 2&apos;de burada olacak.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  cancel: {
    fontSize: fontSize.body,
    color: colors.primary,
    width: 64,
  },
  title: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.text,
  },
  headerSpacer: {
    width: 64,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  hint: {
    fontSize: fontSize.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
