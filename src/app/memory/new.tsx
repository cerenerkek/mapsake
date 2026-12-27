import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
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

import { LockedView } from '@/components/LockedView';
import { PhotoStrip } from '@/components/PhotoStrip';
import { ChipInput } from '@/components/form/ChipInput';
import { DateField } from '@/components/form/DateField';
import { EmotionPicker } from '@/components/form/EmotionPicker';
import { FormField } from '@/components/form/FormField';
import { LocationField, locationHint, type LocationStatus } from '@/components/form/LocationField';
import { isLocked } from '@/db/locked';
import { createMemory, getMemory, listNames, updateMemory } from '@/db/memories';
import { EMOTIONS, type Emotion } from '@/db/types';
import { exifTakenAt } from '@/services/exif';
import { useOwnerId } from '@/services/auth';
import { findLocation, type FindLocationResult, type MemoryLocation } from '@/services/location';
import { pickLocation } from '@/services/locationPicker';
import { useUnlocked } from '@/services/memoryLock';
import {
  deletePersistedPhoto,
  MAX_PHOTOS,
  persistPhoto,
  photoFileUri,
  pickFromGallery,
  takePhoto,
  type PickedPhoto,
} from '@/services/photos';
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
// Fotoğraflar (Bölüm 8), form (Bölüm 9), kaydetme (Bölüm 10), konum (Bölüm 11-12).
// Aynı ekran düzenleme için de kullanılır: /memory/edit/<id> adresi bu dosyayı açar ve `id` gelir.
export default function NewMemoryScreen() {
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!editId;

  // --- Fotoğraflar ---
  const [locked, setLocked] = useState(false); // düzenlenen anı kilitli mi?
  const unlocked = useUnlocked();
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
  const [saving, setSaving] = useState(false); // kaydetme sürüyor mu
  const [loadingEdit, setLoadingEdit] = useState(isEdit); // düzenlenecek anı okunuyor mu
  const [originalDate, setOriginalDate] = useState<Date | null>(null);

  // --- Konum ---
  const [manualLocation, setManualLocation] = useState<MemoryLocation | null>(null); // haritadan seçilen
  // Otomatik bulunan konum, hangi fotoğraf listesi için bulunduğuyla (key) birlikte saklanır
  const [autoResult, setAutoResult] = useState<{ key: string; result: FindLocationResult } | null>(
    null,
  );
  // Konum yalnızca yeni eklenen fotoğraflardan aranır; kayıtlı anının fotoğraflarına bakmayız
  const newPhotos = photos.filter((p) => !p.savedPath);
  const photoKey = newPhotos.map((p) => p.uri).join('|');
  const hasManualLocation = manualLocation !== null;

  // Fotoğraflar değişince konumu yeniden bul. Elle seçilmiş (ya da kayıtlı) konum varsa ona dokunma.
  useEffect(() => {
    const fresh = photos.filter((p) => !p.savedPath);
    if (hasManualLocation || fresh.length === 0) return;
    let cancelled = false; // bu arada fotoğraflar yine değişirse eski sonucu yazma
    findLocation(fresh)
      .catch((error): FindLocationResult => {
        console.warn('[konum] hata', error);
        return { status: 'none' };
      })
      .then((result) => {
        if (cancelled) return;
        console.log('[konum]', result.status === 'found' ? result.location : result.status);
        setAutoResult({ key: photoKey, result });
      });
    return () => {
      cancelled = true;
    };
  }, [photos, photoKey, hasManualLocation]);

  // Sonuç güncel fotoğraflara aitse kullan; değilse hâlâ aranıyor demektir
  const current = autoResult?.key === photoKey ? autoResult.result : null;
  const autoLocation = current?.status === 'found' ? current.location : null;
  const location = manualLocation ?? autoLocation;
  const locationStatus: LocationStatus = manualLocation
    ? 'found'
    : newPhotos.length === 0
      ? 'idle'
      : (current?.status ?? 'loading');

  // Kapalıyken neler doldurulduğunu tek satırda göster: "😊 · 2 etiket · 1 kişi"
  const detailsSummary = [
    emotion ? EMOTIONS[emotion].emoji : null,
    tags.length ? `${tags.length} etiket` : null,
    people.length ? `${people.length} kişi` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // --- Düzenleme: kayıtlı anıyı forma doldur ---
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    getMemory(db, ownerId, editId)
      .then((memory) => {
        if (cancelled) return;
        if (!memory) {
          Alert.alert('Anı bulunamadı', 'Silinmiş olabilir.');
          router.back();
          return;
        }
        const date = new Date(memory.happened_at);
        setLocked(isLocked(memory));
        setTitle(memory.title);
        setNote(memory.note ?? '');
        setManualDate(date);
        setOriginalDate(date);
        setEmotion(memory.emotion);
        setTags(memory.tags);
        setPeople(memory.people);
        setPhotos(
          memory.photos.map((p) => ({
            uri: photoFileUri(p.local_uri),
            width: p.width ?? 0,
            height: p.height ?? 0,
            exif: null,
            assetId: null,
            savedId: p.id,
            savedPath: p.local_uri,
          })),
        );
        if (memory.latitude !== null && memory.longitude !== null) {
          setManualLocation({
            latitude: memory.latitude,
            longitude: memory.longitude,
            source: memory.location_source ?? 'manual',
            placeName: memory.place_name,
          });
        }
        setLoadingEdit(false);
      })
      .catch((error) => showError('Anı açılamadı', error));
    return () => {
      cancelled = true;
    };
  }, [db, ownerId, editId]);

  // --- Öneriler: daha önce kullanılmış etiket ve kişi adları ---
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
  const [peopleSuggestions, setPeopleSuggestions] = useState<string[]>([]);
  useEffect(() => {
    listNames(db, ownerId, 'tags').then(setTagSuggestions);
    listNames(db, ownerId, 'people').then(setPeopleSuggestions);
  }, [db, ownerId]);

  // Tarih: elle seçildiyse o; değilse fotoğraftan; o da yoksa ekranın açıldığı an.
  // Elle seçim, sonradan fotoğraf eklense bile korunur.
  const photoDate = dateFromPhotos(photos);
  const happenedAt = manualDate ?? photoDate ?? openedAt;
  const dateUnchanged =
    isEdit && manualDate !== null && manualDate.getTime() === originalDate?.getTime();
  const dateHint = dateUnchanged
    ? undefined
    : manualDate
      ? '(elle seçildi)'
      : photoDate
        ? '(fotoğraftan)'
        : '(bugün)';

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
      // Geliştirme bilgisi: EXIF'te hangi alanlar var? (GPS var mı diye bakmak için)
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

  // Konum satırına dokununca harita açılır; "Kullan" denirse elle seçilen konum otomatik olanın yerine geçer
  async function handlePickLocation() {
    const picked = await pickLocation(location);
    if (picked) setManualLocation(picked);
  }

  function validate(): FormErrors {
    const found: FormErrors = {};
    if (photos.length === 0) found.photos = 'En az bir fotoğraf eklemelisin.';
    if (!title.trim()) found.title = 'Başlık yazmalısın.';
    return found;
  }

  async function handleSave() {
    if (saving || loadingEdit) return; // çift dokunuşta iki kez kaydetme
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const copied: string[] = []; // hata olursa geri silinecek dosyalar
    try {
      // 1) Yeni fotoğrafları geçici klasörden kalıcı klasöre kopyala (kayıtlı olanlar zaten orada)
      const paths: string[] = [];
      for (const photo of photos) {
        if (photo.savedPath) {
          paths.push(photo.savedPath);
        } else {
          const path = await persistPhoto(photo.uri);
          copied.push(path);
          paths.push(path);
        }
      }

      // 2) Anıyı, fotoğrafları, etiketleri ve kişileri tek transaction'da veritabanına yaz
      const input = {
        title,
        note,
        happenedAt,
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        placeName: location?.placeName ?? null,
        locationSource: location?.source ?? null,
        emotion,
        tags,
        people,
        photos: photos.map((photo, index) => ({
          id: photo.savedId,
          localUri: paths[index],
          width: photo.width || null,
          height: photo.height || null,
          takenAt: exifTakenAt(photo.exif),
        })),
      };

      if (editId) {
        // Düzenleme: güncelle, formdan çıkarılan fotoğrafların dosyalarını sil, detaya geri dön
        const removed = await updateMemory(db, editId, input);
        removed.forEach(deletePersistedPhoto);
        console.log(`[güncellendi] ${editId} · ${photos.length} fotoğraf · ${removed.length} silindi`);
        router.back();
        return;
      }

      const id = await createMemory(db, ownerId, input);
      console.log(`[kaydedildi] ${id} · ${photos.length} fotoğraf`);

      // 3) Ekranı kapat ve Zaman sekmesine geç
      router.back();
      router.navigate('/timeline');
    } catch (error) {
      // Yarım kalan kayıt dosya bırakmasın; form açık kalsın ki kullanıcı tekrar deneyebilsin
      copied.forEach(deletePersistedPhoto);
      setSaving(false);
      showError('Anı kaydedilemedi', error);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Kaydederken modal aşağı kaydırılarak kapatılamasın */}
      <Stack.Screen options={{ gestureEnabled: !saving }} />

      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          disabled={saving}
          hitSlop={12}
          style={styles.headerSide}>
          <Text style={[styles.headerLink, saving && styles.headerDisabled]}>Vazgeç</Text>
        </Pressable>
        <Text style={styles.title}>{isEdit ? 'Anıyı düzenle' : 'Yeni anı'}</Text>
        <Pressable
          onPress={handleSave}
          disabled={saving}
          hitSlop={12}
          style={[styles.headerSide, styles.headerRight]}>
          <Text style={[styles.headerLink, styles.headerSave, saving && styles.headerDisabled]}>
            Kaydet
          </Text>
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

            <FormField label="Konum" hint={locationHint(location)}>
              <LocationField
                status={locationStatus}
                location={location}
                onPress={handlePickLocation}
              />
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

      {(busy || saving || loadingEdit) && (
        <View style={styles.busyOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.busyText}>
            {saving ? 'Kaydediliyor…' : loadingEdit ? 'Anı açılıyor…' : 'Fotoğraflar hazırlanıyor…'}
          </Text>
        </View>
      )}
      {locked && !unlocked && <LockedView onClose={() => router.back()} />}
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
  headerDisabled: {
    opacity: 0.4,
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
