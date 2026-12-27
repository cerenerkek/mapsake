import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import MapView, { Marker, type Region } from '@/components/map/maps';
import { deviceCoords, placeNameFor, type Coords } from '@/services/location';
import { finishPick, pickerInitialLocation } from '@/services/locationPicker';
import { colors, fontSize, radius, spacing } from '@/theme';

// Bu ekran açılınca başlangıç konumu yoksa Türkiye'nin tamamı görünsün
const TURKEY: Region = { latitude: 39, longitude: 35, latitudeDelta: 12, longitudeDelta: 12 };
// Bir noktaya yakınlaşırken kullanılan görüş alanı (~1-2 km)
const CLOSE = { latitudeDelta: 0.02, longitudeDelta: 0.02 };

const keyOf = (c: Coords) => `${c.latitude.toFixed(5)},${c.longitude.toFixed(5)}`;

// 📍 Haritadan konum seçme ekranı. Pini sürükle ya da haritaya dokun; arama kutusuyla yer ara.
// Konum izni olmasa da çalışır (zorunlu özellik: izin reddedilince haritadan seçim).
export default function PickLocationScreen() {
  const mapRef = useRef<MapView>(null);
  const [start] = useState(pickerInitialLocation);
  const [pin, setPin] = useState<Coords | null>(
    start ? { latitude: start.latitude, longitude: start.longitude } : null,
  );
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  // Yer adı: pin her durduğunda, yarım saniye bekleyip bulunur (sürüklerken her an istek atmamak için)
  const [place, setPlace] = useState<{ key: string; name: string | null } | null>(
    start ? { key: keyOf(start), name: start.placeName } : null,
  );
  useEffect(() => {
    if (!pin) return;
    const key = keyOf(pin);
    let cancelled = false;
    const timer = setTimeout(() => {
      placeNameFor(pin).then((name) => {
        if (!cancelled) setPlace({ key, name });
      });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pin]);
  const placeLoading = !!pin && place?.key !== keyOf(pin);

  // Ekran nasıl kapanırsa kapansın (Vazgeç, Android geri tuşu) bekleyen forma "seçilmedi" haberi gitsin.
  // "Kullan"a basıldıysa konum zaten gönderilmiştir; bu ikinci çağrı bir şey yapmaz.
  useEffect(() => () => finishPick(null), []);

  function moveTo(coords: Coords) {
    setPin(coords);
    mapRef.current?.animateToRegion({ ...coords, ...CLOSE }, 400);
  }

  async function handleSearch() {
    const text = query.trim();
    if (!text) return;
    Keyboard.dismiss();
    setSearching(true);
    try {
      const [result] = await Location.geocodeAsync(text);
      if (result) moveTo(result);
      else Alert.alert('Bulunamadı', `"${text}" için bir yer bulunamadı.`);
    } catch {
      Alert.alert('Arama yapılamadı', 'İnternet bağlantını kontrol et ya da haritaya dokunarak seç.');
    } finally {
      setSearching(false);
    }
  }

  async function handleMyLocation() {
    setLocating(true);
    const result = await deviceCoords();
    setLocating(false);
    if (result.status === 'ok') moveTo(result.coords);
    else if (result.status === 'denied')
      Alert.alert('Konum izni yok', 'Sorun değil: haritaya dokunarak ya da arayarak seçebilirsin.');
    else Alert.alert('Konum alınamadı', 'Haritaya dokunarak seçebilirsin.');
  }

  function handleConfirm() {
    if (!pin) return;
    finishPick({
      ...pin,
      source: 'manual',
      placeName: place?.key === keyOf(pin) ? place.name : null,
    });
    router.back();
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerSide}>
          <Text style={styles.headerLink}>Vazgeç</Text>
        </Pressable>
        <Text style={styles.title}>Konum seç</Text>
        <Pressable
          onPress={handleConfirm}
          disabled={!pin}
          hitSlop={12}
          style={[styles.headerSide, styles.headerRight]}>
          <Text style={[styles.headerLink, styles.bold, !pin && styles.disabled]}>Kullan</Text>
        </Pressable>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={handleSearch}
          placeholder="Yer ara: Galata Kulesi, Venedik…"
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          style={styles.searchInput}
        />
        {searching && <ActivityIndicator size="small" color={colors.primary} />}
      </View>

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={start ? { ...start, ...CLOSE } : TURKEY}
          onPress={(e) => setPin(e.nativeEvent.coordinate)}
          showsUserLocation={false}>
          {pin && (
            <Marker
              coordinate={pin}
              draggable
              onDragEnd={(e) => setPin(e.nativeEvent.coordinate)}
              pinColor={colors.primary}
            />
          )}
        </MapView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Konumuma git"
          onPress={handleMyLocation}
          style={styles.myLocation}>
          {locating ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="navigate" size={20} color={colors.primary} />
          )}
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Ionicons
          name={pin ? 'location' : 'hand-left-outline'}
          size={22}
          color={pin ? colors.primary : colors.textMuted}
        />
        <View style={styles.footerTexts}>
          {pin ? (
            <>
              <Text style={styles.place} numberOfLines={1}>
                {placeLoading ? 'Yer adı bulunuyor…' : (place?.name ?? 'Adı bilinmeyen yer')}
              </Text>
              <Text style={styles.coords}>
                {pin.latitude.toFixed(4)}, {pin.longitude.toFixed(4)} · pini sürükleyerek düzelt
              </Text>
            </>
          ) : (
            <Text style={styles.coords}>Haritaya dokunarak pin bırak ya da yukarıdan ara</Text>
          )}
        </View>
      </View>
    </SafeAreaView>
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
    padding: spacing.md,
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
  bold: {
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
  title: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.text,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: fontSize.body,
    color: colors.text,
  },
  mapWrap: {
    flex: 1,
  },
  myLocation: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  footerTexts: {
    flex: 1,
  },
  place: {
    fontSize: fontSize.body,
    fontWeight: '600',
    color: colors.text,
  },
  coords: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
});
