import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, Switch, Text, View } from 'react-native';

import {
  askNotificationPermission,
  remindersOn,
  setNearbyOn,
  setRemindersOn,
  useNearbyOn,
} from '@/reminders';
import { colors, fontSize, radius, spacing } from '@/theme';

function explainPermission(title: string, message: string) {
  Alert.alert(title, message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
  ]);
}

async function allowNotifications() {
  if (await askNotificationPermission()) return true;
  explainPermission(
    'Bildirim izni kapalı',
    'Hatırlatma gelmesi için ayarlardan bildirimlere izin ver.',
  );
  return false;
}

async function allowLocation() {
  if ((await Location.requestForegroundPermissionsAsync()).granted) return true;
  explainPermission(
    'Konum izni kapalı',
    'Anılarına yaklaştığını anlayabilmek için ayarlardan konuma izin ver.',
  );
  return false;
}

// Ben sekmesindeki hatırlatma anahtarları. İzinler yalnızca ilgili anahtar açılınca istenir.
export function ReminderCards({ userId }: { userId: string }) {
  const db = useSQLiteContext();
  const [anniversary, setAnniversary] = useState(remindersOn);
  const nearby = useNearbyOn();

  async function toggleAnniversary(next: boolean) {
    setAnniversary(next); // anahtar parmağı beklemesin; olmazsa geri alınır
    try {
      if (next && !(await allowNotifications())) {
        setAnniversary(false);
        return;
      }
      await setRemindersOn(db, userId, next);
    } catch (error) {
      failed(error);
      setAnniversary(remindersOn());
    }
  }

  async function toggleNearby(next: boolean) {
    try {
      if (next && !((await allowNotifications()) && (await allowLocation()))) return;
      setNearbyOn(next);
    } catch (error) {
      failed(error);
    }
  }

  return (
    <>
      <ToggleCard
        icon="notifications-outline"
        title="Bir yıl önce bugün"
        text="Anılarının yıl dönümünde sabah 10'da hatırlatır."
        value={anniversary}
        onChange={toggleAnniversary}
      />
      <ToggleCard
        icon="navigate-outline"
        title="Yakındaki anılar"
        text="Uygulama açıkken bir anının yanından geçersen hatırlatır."
        value={nearby}
        onChange={toggleNearby}
      />
    </>
  );
}

function failed(error: unknown) {
  console.error('[hatırlatma]', error);
  Alert.alert('Ayar değiştirilemedi', 'Tekrar dener misin?');
}

type ToggleProps = {
  icon: 'notifications-outline' | 'navigate-outline';
  title: string;
  text: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

function ToggleCard({ icon, title, text, value, onChange }: ToggleProps) {
  return (
    <View style={styles.card}>
      <Ionicons name={icon} size={24} color={colors.primary} />
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.status}>{text}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary }}
        accessibilityLabel={title}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  texts: { flex: 1, gap: 4 },
  title: { fontSize: fontSize.body, fontWeight: '600', color: colors.text },
  status: { fontSize: fontSize.caption, lineHeight: 18, color: colors.textMuted },
});
