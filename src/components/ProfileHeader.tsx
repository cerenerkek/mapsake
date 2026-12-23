import Ionicons from '@expo/vector-icons/Ionicons';
import type { User } from '@supabase/supabase-js';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { avatarPathOf, loadAvatar, pickAvatar, removeAvatar, saveAvatar } from '@/services/profile';
import { usernameOf } from '@/services/username';
import { colors, fontSize, spacing } from '@/theme';

const AVATAR = 60;

// Ben sekmesinin başlığı: solda profil fotoğrafı, yanında kullanıcı adı, en sağda çıkış simgesi.
export function ProfileHeader({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const username = usernameOf(user) ?? '';
  const avatarPath = avatarPathOf(user);
  const [avatar, setAvatar] = useState<{ path: string; uri: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!avatarPath) return;
    let active = true;
    loadAvatar(avatarPath)
      .then((uri) => {
        if (active) setAvatar({ path: avatarPath, uri });
      })
      .catch((error) => console.warn('[profil fotoğrafı açılamadı]', String(error)));
    return () => {
      active = false;
    };
  }, [avatarPath]);
  const avatarUri = avatar?.path === avatarPath ? avatar?.uri : undefined;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      Alert.alert('Kaydedilemedi', error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  const changePhoto = () =>
    run(async () => {
      const uri = await pickAvatar();
      if (uri) await saveAvatar(user, uri);
    });

  function handleAvatarPress() {
    if (!avatarPath) {
      changePhoto();
      return;
    }
    Alert.alert('Profil fotoğrafı', undefined, [
      { text: 'Yeni fotoğraf seç', onPress: changePhoto },
      { text: 'Kaldır', style: 'destructive', onPress: () => run(() => removeAvatar(user)) },
      { text: 'Vazgeç', style: 'cancel' },
    ]);
  }

  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profil fotoğrafını değiştir"
        disabled={busy}
        onPress={handleAvatarPress}>
        <View style={styles.avatar}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.photo} contentFit="cover" />
          ) : (
            <Text style={styles.letter}>{username.charAt(0).toUpperCase()}</Text>
          )}
          {busy && (
            <View style={styles.busy}>
              <ActivityIndicator color={colors.surface} />
            </View>
          )}
        </View>
        <View style={styles.camera}>
          <Ionicons name="camera" size={12} color={colors.surface} />
        </View>
      </Pressable>

      <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {username}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Çıkış yap"
        disabled={busy}
        onPress={onSignOut}
        hitSlop={12}
        style={({ pressed }) => pressed && styles.pressed}>
        <Ionicons name="log-out-outline" size={28} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
  },
  photo: { width: AVATAR, height: AVATAR },
  letter: { fontSize: fontSize.title, fontWeight: '700', color: colors.primary },
  busy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  camera: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  name: { flex: 1, fontSize: fontSize.display, fontWeight: '700', color: colors.text },
  pressed: { opacity: 0.6 },
});
