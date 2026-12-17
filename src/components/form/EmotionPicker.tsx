import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EMOTIONS, type Emotion } from '@/db/types';
import { colors, radius, spacing } from '@/theme';

type Props = {
  value: Emotion | null;
  onChange: (emotion: Emotion | null) => void;
};

const EMOTION_KEYS = Object.keys(EMOTIONS) as Emotion[];

// 5 duygu düğmesi. Dokununca seçilir, seçiliye tekrar dokununca seçim kalkar (duygu zorunlu değil).
export function EmotionPicker({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      {EMOTION_KEYS.map((key) => {
        const selected = value === key;
        const { emoji, label } = EMOTIONS[key];
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={() => onChange(selected ? null : key)}
            style={[styles.option, selected && styles.optionSelected]}>
            <Text style={styles.emoji}>{emoji}</Text>
            <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  emoji: {
    fontSize: 24,
  },
  label: {
    fontSize: 11,
    color: colors.textMuted,
  },
  labelSelected: {
    color: colors.text,
    fontWeight: '600',
  },
});
