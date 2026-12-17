import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoStrip } from '@/components/PhotoStrip';
import { MAX_PHOTOS, pickFromGallery, takePhoto, type PickedPhoto } from '@/services/photos';
import { colors, fontSize, radius, spacing } from '@/theme';

// ➕ Yeni anı ekranı. Sekmelerin üstüne alttan kayarak açılır (modal).
// Bölüm 8: fotoğraf çekme ve galeriden çoklu seçme. Form alanları Bölüm 9'da gelecek.
export default function NewMemoryScreen() {
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [cameraDenied, setCameraDenied] = useState(false);
  // Seçici fotoğrafları hazırlarken (iCloud'dan indirme, JPEG'e çevirme) true olur
  const [busy, setBusy] = useState(false);

  const remaining = MAX_PHOTOS - photos.length;

  async function handleTakePhoto() {
    try {
      const result = await takePhoto();
      if (result.status === 'denied') {
        setCameraDenied(true);
        return;
      }
      setCameraDenied(false);
      if (result.status === 'ok') {
        setPhotos((current) => [...current, result.photo].slice(0, MAX_PHOTOS));
      }
    } catch (error) {
      showError('Fotoğraf çekilemedi', error);
    }
  }

  async function handlePickFromGallery() {
    setBusy(true);
    const startedAt = Date.now();
    try {
      const picked = await pickFromGallery(remaining);
      console.log(`[galeri] ${picked.length} fotoğraf ${Date.now() - startedAt} ms'de geldi`);
      if (picked.length > 0) {
        setPhotos((current) => {
          // Aynı fotoğraf iki kez eklenmesin
          const known = new Set(current.map((p) => p.uri));
          const fresh = picked.filter((p) => !known.has(p.uri));
          return [...current, ...fresh].slice(0, MAX_PHOTOS);
        });
      }
    } catch (error) {
      showError('Fotoğraflar eklenemedi', error);
    } finally {
      setBusy(false);
    }
  }

  function handleRemove(index: number) {
    setPhotos((current) => current.filter((_, i) => i !== index));
  }

  function handleAddMore() {
    Alert.alert('Fotoğraf ekle', `En fazla ${remaining} fotoğraf daha ekleyebilirsin.`, [
      { text: 'Fotoğraf çek', onPress: handleTakePhoto },
      { text: 'Galeriden seç', onPress: handlePickFromGallery },
      { text: 'Vazgeç', style: 'cancel' },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Vazgeç</Text>
        </Pressable>
        <Text style={styles.title}>Yeni anı</Text>
        {/* Başlığın tam ortada durması için sağda boş bir kutu */}
        <View style={styles.headerSpacer} />
      </View>

      {photos.length === 0 ? (
        <View style={styles.pickArea}>
          <Text style={styles.pickTitle}>Anına fotoğraf ekle</Text>
          <Text style={styles.pickHint}>En fazla {MAX_PHOTOS} fotoğraf. İlk fotoğraf kapak olur.</Text>

          <View style={styles.bigButtons}>
            <BigButton icon="camera-outline" label="Fotoğraf çek" onPress={handleTakePhoto} />
            <BigButton icon="images-outline" label="Galeriden seç" onPress={handlePickFromGallery} />
          </View>
        </View>
      ) : (
        <View style={styles.selectedArea}>
          <Text style={styles.sectionLabel}>
            Fotoğraflar · {photos.length}/{MAX_PHOTOS}
          </Text>
          <PhotoStrip
            photos={photos}
            canAddMore={remaining > 0}
            onRemove={handleRemove}
            onAddMore={handleAddMore}
          />
          <Text style={styles.formHint}>Başlık, not, tarih ve duygu alanları Bölüm 9&apos;da gelecek.</Text>
        </View>
      )}

      {busy && (
        <View style={styles.busyOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.busyText}>Fotoğraflar hazırlanıyor…</Text>
        </View>
      )}

      {cameraDenied && (
        <View style={styles.deniedBox}>
          <Ionicons name="camera-reverse-outline" size={20} color={colors.text} />
          <View style={styles.deniedTextBox}>
            <Text style={styles.deniedText}>
              Kamera izni verilmedi. Galeriden seçebilir ya da Ayarlar&apos;dan izin verebilirsin.
            </Text>
            <Pressable onPress={() => Linking.openSettings()} hitSlop={8}>
              <Text style={styles.deniedLink}>Ayarları aç</Text>
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

/** Beklenmeyen bir hata olursa sessizce kaybolmasın: kullanıcıya göster, terminale yaz. */
function showError(title: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[${title}]`, error);
  Alert.alert(title, message);
}

function BigButton({
  icon,
  label,
  onPress,
}: {
  icon: 'camera-outline' | 'images-outline';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.bigButton, pressed && styles.pressed]}>
      <Ionicons name={icon} size={32} color={colors.primary} />
      <Text style={styles.bigButtonLabel}>{label}</Text>
    </Pressable>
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
  pickArea: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  pickTitle: {
    fontSize: fontSize.title,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  pickHint: {
    marginTop: spacing.sm,
    fontSize: fontSize.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  bigButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  bigButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bigButtonLabel: {
    fontSize: fontSize.body,
    fontWeight: '600',
    color: colors.text,
  },
  pressed: {
    opacity: 0.7,
  },
  selectedArea: {
    flex: 1,
    paddingTop: spacing.md,
  },
  sectionLabel: {
    paddingHorizontal: spacing.md,
    fontSize: fontSize.caption,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  formHint: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    fontSize: fontSize.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  busyOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: 'rgba(251, 247, 240, 0.85)',
  },
  busyText: {
    fontSize: fontSize.body,
    color: colors.text,
  },
  deniedBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  deniedTextBox: {
    flex: 1,
    gap: spacing.xs,
  },
  deniedText: {
    fontSize: fontSize.caption,
    color: colors.text,
    lineHeight: 18,
  },
  deniedLink: {
    fontSize: fontSize.caption,
    fontWeight: '700',
    color: colors.primary,
  },
});
