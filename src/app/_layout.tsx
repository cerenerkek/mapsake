import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Kök düzen (root layout): uygulama açılınca ilk çalışan dosya.
// Tüm ekranlar bunun içinde gösterilir. Bölüm 5'te buraya sekmeleri ekleyeceğiz.
export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
