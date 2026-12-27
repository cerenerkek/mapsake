import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { LockedView } from '@/components/LockedView';
import { ShareCard } from '@/components/ShareCard';
import { isLocked } from '@/db/locked';
import { getMemory, type MemoryDetail } from '@/db/memories';
import { useOwnerId } from '@/services/auth';
import { useUnlocked } from '@/services/memoryLock';
import { photoFileUri } from '@/services/photos';
import { colors, fontSize, radius, spacing } from '@/theme';

// 📤 Paylaşım kartı: anının fotoğrafı ve haritası tek görselde. Fotoğraf seçilir, istenirse harita
// gizlenir; "Paylaş" telefonun kendi paylaşım menüsünü (WhatsApp, Instagram, Fotoğraflar…) açar.
export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const ownerId = useOwnerId();
  const window = useWindowDimensions();
  const cardRef = useRef<ComponentRef<typeof View>>(null);

  const [memory, setMemory] = useState<MemoryDetail | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [readyPhotoId, setReadyPhotoId] = useState<string | null>(null);
  const [mapWanted, setMapWanted] = useState(true);
  const [mapImage, setMapImage] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let active = true;
    getMemory(db, ownerId, id)
      .then((row) => {
        if (!active) return;
        if (row) setMemory(row);
        else router.back();
      })
      .catch((error) => console.error('[paylaşım]', error));
    return () => {
      active = false;
    };
  }, [db, ownerId, id]);

  const unlocked = useUnlocked();
  const photo = memory?.photos[photoIndex];
  const hasLocation = !!memory && memory.latitude !== null && memory.longitude !== null;
  const showMap = hasLocation && mapWanted && !mapFailed;
  const ready = !!photo && readyPhotoId === photo.id && (!showMap || mapImage !== null);

  async function share() {
    setSharing(true);
    let file: string | null = null;
    try {
      file = await captureRef(cardRef, { format: 'jpg', quality: 0.95, fileName: 'mapsake-' });
      await Sharing.shareAsync(file, {
        mimeType: 'image/jpeg',
        UTI: 'public.jpeg',
        dialogTitle: 'Anıyı paylaş',
      });
    } catch (error) {
      console.error('[paylaşım]', error);
      Alert.alert('Paylaşılamadı', 'Görsel hazırlanırken bir sorun oldu. Tekrar dener misin?');
    } finally {
      // Android'de alıcı uygulama dosyayı menü kapandıktan sonra da okuyabilir; geçici klasörü sistem temizler
      if (file && process.env.EXPO_OS === 'ios') releaseCapture(file);
      setSharing(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kapat"
          hitSlop={12}
          onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.heading}>Paylaşım kartı</Text>
        <View style={styles.headerSpace} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {memory && photo ? (
          <View style={styles.shadow}>
            <ShareCard
              ref={cardRef}
              memory={memory}
              photoPath={photo.local_uri}
              width={Math.min(window.width - spacing.lg * 2, 400)}
              showMap={showMap}
              mapImage={mapImage}
              onMapImage={setMapImage}
              onMapFailed={() => setMapFailed(true)}
              onPhotoReady={() => setReadyPhotoId(photo.id)}
            />
          </View>
        ) : memory ? (
          <Text style={styles.hint}>Bu anının fotoğrafı yok.</Text>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}

        {memory && memory.photos.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbs}>
            {memory.photos.map((p, index) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`${index + 1}. fotoğraf`}
                accessibilityState={{ selected: index === photoIndex }}
                onPress={() => setPhotoIndex(index)}
                style={[styles.thumb, index === photoIndex && styles.thumbSelected]}>
                <Image
                  source={{ uri: photoFileUri(p.local_uri) }}
                  style={styles.thumbImage}
                  contentFit="cover"
                />
              </Pressable>
            ))}
          </ScrollView>
        )}

        {hasLocation && !mapFailed && (
          <View style={styles.option}>
            <View style={styles.optionTexts}>
              <Text style={styles.optionTitle}>Haritayı göster</Text>
              <Text style={styles.hint}>Kapatırsan konum ve yer adı görselde olmaz.</Text>
            </View>
            <Switch
              value={mapWanted}
              onValueChange={setMapWanted}
              trackColor={{ true: colors.primary }}
              accessibilityLabel="Haritayı göster"
            />
          </View>
        )}
        {mapFailed && (
          <Pressable accessibilityRole="button" onPress={() => setMapFailed(false)}>
            <Text style={styles.hint}>
              Harita yüklenemedi, kart haritasız hazırlandı. <Text style={styles.link}>Tekrar dene</Text>
            </Text>
          </Pressable>
        )}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        disabled={!ready || sharing}
        onPress={share}
        style={[styles.button, (!ready || sharing) && styles.buttonDisabled]}>
        {sharing ? (
          <ActivityIndicator color={colors.surface} />
        ) : (
          <>
            <Ionicons name="share-outline" size={20} color={colors.surface} />
            <Text style={styles.buttonText}>Paylaş</Text>
          </>
        )}
      </Pressable>
      {memory && isLocked(memory) && !unlocked && <LockedView onClose={() => router.back()} />}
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
  headerSpace: { width: 24 },
  content: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  shadow: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  thumbs: { alignSelf: 'stretch', paddingHorizontal: spacing.lg },
  thumb: {
    marginRight: spacing.sm,
    padding: 2,
    borderRadius: radius.sm + 2,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbSelected: { borderColor: colors.primary },
  thumbImage: { width: 56, height: 56, borderRadius: radius.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    alignSelf: 'stretch',
    marginHorizontal: spacing.lg,
  },
  optionTexts: { flex: 1, gap: 2 },
  optionTitle: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  hint: { fontSize: fontSize.caption, lineHeight: 18, color: colors.textMuted },
  link: { fontWeight: '600', color: colors.primary },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 52,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { fontSize: fontSize.body, fontWeight: '700', color: colors.surface },
});
