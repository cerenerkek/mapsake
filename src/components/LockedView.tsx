import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { canLock, unlockMemories } from '@/services/memoryLock';
import { colors, fontSize, radius, spacing } from '@/theme';

// Kilitli bir anının üstünü kapatan ekran. Açılınca bir kez kendiliğinden sorar; vazgeçilirse düğme kalır.
export function LockedView({ onClose }: { onClose: () => void }) {
  const [message, setMessage] = useState('Açmak için yüzünü, parmak izini ya da telefon şifreni kullan.');

  async function unlock() {
    try {
      if (!(await canLock())) {
        setMessage('Bu telefonda ekran kilidi yok. Telefonun ayarlarından bir şifre belirleyip tekrar dene.');
        return;
      }
      await unlockMemories();
    } catch (error) {
      console.error('[kilit]', error);
      setMessage('Kilit açılamadı. Tekrar dener misin?');
    }
  }

  useEffect(() => {
    // Uygulama arka plandayken kilitlendiyse sorma; kullanıcı dönünce düğmeye basar
    if (AppState.currentState === 'active') {
      unlockMemories().catch((error) => console.warn('[kilit]', String(error)));
    }
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <Ionicons name="lock-closed" size={36} color={colors.primary} />
      </View>
      <Text style={styles.title}>Kilitli anı</Text>
      <Text style={styles.message}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={unlock} style={styles.button}>
        <Text style={styles.buttonText}>Kilidi aç</Text>
      </Pressable>
      <Pressable accessibilityRole="button" hitSlop={12} onPress={onClose}>
        <Text style={styles.close}>Geri dön</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Altındaki ekranı (ör. yarım kalmış düzenleme formunu) bozmadan tamamen örter
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  icon: {
    width: 80,
    height: 80,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  title: { fontSize: fontSize.display, fontWeight: '700', color: colors.text },
  message: { textAlign: 'center', fontSize: fontSize.body, lineHeight: 22, color: colors.textMuted },
  button: {
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  buttonText: { fontSize: fontSize.body, fontWeight: '700', color: colors.surface },
  close: { fontSize: fontSize.body, color: colors.textMuted },
});
