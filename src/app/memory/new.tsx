import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoStrip } from '@/components/PhotoStrip';
import { ChipInput } from '@/components/form/ChipInput';
import { DateField } from '@/components/form/DateField';
import { EmotionPicker } from '@/components/form/EmotionPicker';
import { FormField } from '@/components/form/FormField';
import { listNames } from '@/db/memories';
import { EMOTIONS, type Emotion } from '@/db/types';
import { exifTakenAt } from '@/services/exif';
import { MAX_PHOTOS, pickFromGallery, takePhoto, type PickedPhoto } from '@/services/photos';
import { colors, fontSize, radius, spacing } from '@/theme';

const TITLE_MAX = 80;

type FormErrors = { photos?: string; title?: string };

/** Kapak fotoğrafının, o yoksa tarihi olan ilk fotoğrafın çekim tarihi. */
function dateFromPhotos(photos: PickedPhoto[]) {
  for (const photo of photos) {
    const date = exifTakenAt(photo.exif);
    if (date) return date;
  }
  return null;
}

// ➕ Yeni anı ekranı. Sekmelerin üstüne alttan kayarak açılır (modal).
// Bölüm 8: fotoğraflar. Bölüm 9: form. Bölüm 10: veritabanına kaydetme.
export default function NewMemoryScreen() {
  const db = useSQLiteContext();

  // --- Fotoğraflar ---
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [cameraDenied, setCameraDenied] = useState(false);
  const [busy, setBusy] = useState(false); // seçici fotoğrafları hazırlarken

  // --- Form alanları ---
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [openedAt] = useState(() => new Date()); // ekranın açıldığı an: tarih bulunamazsa kullanılır
  const [manualDate, setManualDate] = useState<Date | null>(null); // kullanıcı elle seçtiyse
  const [emotion, setEmotion] = useState<Emotion | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [people, setPeople] = useState<string[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [showDetails, setShowDetails] = useState(false); // "Daha fazla ayrıntı" açık mı

  // Kapalıyken neler doldurulduğunu tek satırda göster: "😊 · 2 etiket · 1 kişi"
  const detailsSummary = [
    emotion ? EMOTIONS[emotion].emoji : null,
    tags.length ? `${tags.length} etiket` : null,
    people.length ? `${people.length} kişi` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // --- Öneriler: daha önce kullanılmış etiket ve kişi adları ---
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
  const [peopleSuggestions, setPeopleSuggestions] = useState<string[]>([]);
  useEffect(() => {
    listNames(db, 'tags').then(setTagSuggestions);
    listNames(db, 'people').then(setPeopleSuggestions);
  }, [db]);

  // Tarih: elle seçildiyse o; değilse fotoğraftan; o da yoksa ekranın açıldığı an.
  // Elle seçim, sonradan fotoğraf eklense bile korunur.
  const photoDate = dateFromPhotos(photos);
  const happenedAt = manualDate ?? photoDate ?? openedAt;
  const dateHint = manualDate ? '(elle seçildi)' : photoDate ? '(fotoğraftan)' : '(bugün)';

  const remaining = MAX_PHOTOS - photos.length;

  function addPhotos(newPhotos: PickedPhoto[]) {
    setPhotos((current) => {
      // Aynı fotoğraf iki kez eklenmesin
      const known = new Set(current.map((p) => p.uri));
      const fresh = newPhotos.filter((p) => !known.has(p.uri));
      return [...current, ...fresh].slice(0, MAX_PHOTOS);
    });
    setErrors((e) => ({ ...e, photos: undefined }));
    if (__DEV__ && newPhotos[0]) {
      // Geliştirme bilgisi: EXIF'te hangi alanlar var? (Gün 3'te GPS için bakacağız)
      console.log('[exif alanları]', Object.keys(newPhotos[0].exif ?? {}).join(', ') || '(yok)');
    }
  }

  async function handleTakePhoto() {
    try {
      const result = await takePhoto();
      if (result.status === 'denied') {
        setCameraDenied(true);
        return;
      }
      setCameraDenied(false);
      if (result.status === 'ok') addPhotos([result.photo]);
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
      if (picked.length > 0) addPhotos(picked);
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

  function validate(): FormErrors {
    const found: FormErrors = {};
    if (photos.length === 0) found.photos = 'En az bir fotoğraf eklemelisin.';
    if (!title.trim()) found.title = 'Başlık yazmalısın.';
    return found;
  }

  function handleSave() {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // Bölüm 10'da burada veritabanına kaydedeceğiz. Şimdilik formun doğru toplandığını gösteriyoruz.
    console.log('[form]', {
      title: title.trim(),
      note: note.trim() || null,
      happenedAt: happenedAt.toISOString(),
      dateSource: dateHint,
      emotion,
      tags,
      people,
      photos: photos.length,
    });
    Alert.alert('Form hazır ✓', 'Kaydetme Bölüm 10’da eklenecek. Bilgilerin özeti terminale yazıldı.');
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerSide}>
          <Text style={styles.headerLink}>Vazgeç</Text>
        </Pressable>
        <Text style={styles.title}>Yeni anı</Text>
        <Pressable onPress={handleSave} hitSlop={12} style={[styles.headerSide, styles.headerRight]}>
          <Text style={[styles.headerLink, styles.headerSave]}>Kaydet</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled" // klavye açıkken butonlara tek dokunuş yetsin
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
          {/* Fotoğraflar */}
          <View style={styles.photoSection}>
            <Text style={[styles.sectionLabel, styles.padded]}>
              Fotoğraflar <Text style={styles.required}>*</Text>
              {photos.length > 0 ? ` · ${photos.length}/${MAX_PHOTOS}` : ''}
            </Text>
            {photos.length === 0 ? (
              <View style={[styles.bigButtons, styles.padded]}>
                <BigButton icon="camera-outline" label="Fotoğraf çek" onPress={handleTakePhoto} />
                <BigButton icon="images-outline" label="Galeriden seç" onPress={handlePickFromGallery} />
              </View>
            ) : (
              <PhotoStrip
                photos={photos}
                canAddMore={remaining > 0}
                onRemove={handleRemove}
                onAddMore={handleAddMore}
              />
            )}
            {errors.photos ? <Text style={[styles.error, styles.padded]}>{errors.photos}</Text> : null}
          </View>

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

          <View style={[styles.fields, styles.padded]}>
            <FormField label="Başlık" required error={errors.title}>
              <TextInput
                value={title}
                onChangeText={(t) => {
                  setTitle(t);
                  if (t.trim()) setErrors((e) => ({ ...e, title: undefined }));
                }}
                placeholder="Örn. Moda sahilinde gün batımı"
                placeholderTextColor={colors.textMuted}
                maxLength={TITLE_MAX}
                returnKeyType="next"
                style={[styles.input, errors.title ? styles.inputError : null]}
              />
            </FormField>

            <FormField label="Not">
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Bu anı hakkında birkaç cümle…"
                placeholderTextColor={colors.textMuted}
                multiline
                textAlignVertical="top"
                style={[styles.input, styles.noteInput]}
              />
            </FormField>

            <FormField label="Tarih" hint={dateHint}>
              <DateField value={happenedAt} onChange={setManualDate} />
            </FormField>

            <FormField label="Konum">
              <View style={styles.locationPlaceholder}>
                <Ionicons name="location-outline" size={20} color={colors.textMuted} />
                <Text style={styles.locationText}>Gün 3&apos;te eklenecek</Text>
              </View>
            </FormField>

            {/* İsteğe bağlı ayrıntılar: varsayılan olarak kapalı, dokununca açılır */}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showDetails }}
              onPress={() => setShowDetails((open) => !open)}
              style={styles.detailsToggle}>
              <Ionicons
                name={showDetails ? 'chevron-down' : 'chevron-forward'}
                size={18}
                color={colors.primary}
              />
              <Text style={styles.detailsToggleText}>Daha fazla ayrıntı</Text>
              <Text style={styles.detailsSummary} numberOfLines={1}>
                {detailsSummary || 'duygu, etiket, kişi'}
              </Text>
            </Pressable>

            {showDetails && (
              <>
                <FormField label="Duygu">
                  <EmotionPicker value={emotion} onChange={setEmotion} />
                </FormField>

                <FormField label="Etiketler">
                  <ChipInput
                    values={tags}
                    onChange={setTags}
                    suggestions={tagSuggestions}
                    placeholder="deniz, akşam yemeği…"
                  />
                </FormField>

                <FormField label="Kişiler">
                  <ChipInput
                    values={people}
                    onChange={setPeople}
                    suggestions={peopleSuggestions}
                    placeholder="Kimlerle birlikteydin?"
                  />
                </FormField>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {busy && (
        <View style={styles.busyOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.busyText}>Fotoğraflar hazırlanıyor…</Text>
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
      <Ionicons name={icon} size={28} color={colors.primary} />
      <Text style={styles.bigButtonLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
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
  headerSide: {
    width: 72,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerLink: {
    fontSize: fontSize.body,
    color: colors.primary,
  },
  headerSave: {
    fontWeight: '700',
  },
  title: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.text,
  },
  scrollContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl * 2,
    gap: spacing.lg,
  },
  padded: {
    paddingHorizontal: spacing.md,
  },
  photoSection: {
    gap: spacing.sm,
  },
  sectionLabel: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  required: {
    color: colors.primary,
  },
  bigButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  bigButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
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
  fields: {
    gap: spacing.lg,
  },
  input: {
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontSize: fontSize.body,
    color: colors.text,
  },
  inputError: {
    borderColor: '#C0392B',
  },
  noteInput: {
    minHeight: 100,
  },
  error: {
    fontSize: fontSize.caption,
    color: '#C0392B',
  },
  locationPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  locationText: {
    fontSize: fontSize.body,
    color: colors.textMuted,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  detailsToggleText: {
    fontSize: fontSize.body,
    fontWeight: '600',
    color: colors.primary,
  },
  detailsSummary: {
    flex: 1,
    textAlign: 'right',
    fontSize: fontSize.caption,
    color: colors.textMuted,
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
    marginHorizontal: spacing.md,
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
