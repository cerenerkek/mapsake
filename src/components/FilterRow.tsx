import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

type Option = { key: string; label: string };
type Props = {
  title: string;
  options: Option[];
  selected: string[];
  onToggle: (key: string) => void;
};

// Yana kayan filtre düğmeleri: "Kişi  [Ayşe] [Ali] …". Seçenek yoksa satır hiç görünmez.
export function FilterRow({ title, options, selected, onToggle }: Props) {
  if (options.length === 0) return null;
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.options}>
        {options.map(({ key, label }) => {
          const isSelected = selected.includes(key);
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${title}: ${label}`}
              onPress={() => onToggle(key)}
              style={[styles.option, isSelected && styles.optionSelected]}>
              <Text style={[styles.label, isSelected && styles.labelSelected]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { width: 72, paddingLeft: spacing.md, fontSize: fontSize.caption, color: colors.textMuted },
  options: { gap: spacing.sm, paddingRight: spacing.md },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  label: { fontSize: fontSize.caption, color: colors.text },
  labelSelected: { fontWeight: '600' },
});
