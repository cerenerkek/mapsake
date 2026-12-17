import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

// Sekme çubuğunun ortasındaki yuvarlak mercan ➕ butonu.
// Bir sekme gibi davranmaz: dokununca "Yeni anı" ekranını alttan açar.
export function AddMemoryButton() {
  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Yeni anı ekle"
        onPress={() => router.push('/memory/new')}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Ionicons name="add" size={34} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignItems: 'center',
  },
  button: {
    width: 60,
    height: 60,
    marginTop: -22, // çubuktan yukarı taşsın
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.surface,
    // gölge (iPhone)
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    // gölge (Android)
    elevation: 6,
  },
  pressed: {
    transform: [{ scale: 0.94 }],
  },
});
