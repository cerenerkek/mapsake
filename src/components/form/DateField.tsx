import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

type Props = {
  value: Date;
  onChange: (date: Date) => void;
};

/** "14 Temmuz 2024, 19:32" */
export function formatDateTime(date: Date) {
  return date.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Tarih ve saat seçici. Her platform kendi alışılmış görünümünü kullanır:
//  - iPhone: tarihin yanında küçük kutular; dokununca takvim/saat açılır (display="compact")
//  - Android: tarih satırına dokununca önce sistemin tarih penceresi, ardından saat penceresi açılır
export function DateField({ value, onChange }: Props) {
  const now = new Date();

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.iosRow}>
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <DateTimePicker
          value={value}
          mode="datetime"
          display="compact"
          locale="tr-TR"
          maximumDate={now}
          accentColor={colors.primary}
          themeVariant="light"
          onValueChange={(_event, date) => onChange(date)}
        />
      </View>
    );
  }

  function openAndroidPickers() {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      maximumDate: now,
      onValueChange: (_event, pickedDate) => {
        // Tarih seçildi, şimdi saati sor
        DateTimePickerAndroid.open({
          value: pickedDate,
          mode: 'time',
          is24Hour: true,
          onValueChange: (_e, pickedTime) => {
            const combined = new Date(pickedDate);
            combined.setHours(pickedTime.getHours(), pickedTime.getMinutes(), 0, 0);
            onChange(combined > now ? now : combined);
          },
        });
      },
    });
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Tarihi değiştir"
      onPress={openAndroidPickers}
      style={({ pressed }) => [styles.androidRow, pressed && styles.pressed]}>
      <Ionicons name="calendar-outline" size={20} color={colors.primary} />
      <Text style={styles.androidText}>{formatDateTime(value)}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  androidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  androidText: {
    flex: 1,
    fontSize: fontSize.body,
    color: colors.text,
  },
  pressed: {
    opacity: 0.7,
  },
});
