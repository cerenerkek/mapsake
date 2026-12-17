import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/theme';

type Props = {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  /** Daha önce kullanılmış adlar; yazarken öneri olarak gösterilir */
  suggestions: string[];
  maxLength?: number;
};

const normalize = (text: string) => text.trim().toLocaleLowerCase('tr');

// Etiket ve kişi girişi: yazıp Enter'a (ya da virgüle) basınca çip olur, ✕ ile silinir.
// Aynı ad iki kez eklenmez (büyük/küçük harf fark etmez). Yazarken eski adlar öneri olarak çıkar.
export function ChipInput({ values, onChange, placeholder, suggestions, maxLength = 30 }: Props) {
  const [text, setText] = useState('');

  function addChips(raw: string) {
    const next = [...values];
    for (const part of raw.split(',')) {
      const name = part.trim().slice(0, maxLength);
      if (name && !next.some((v) => normalize(v) === normalize(name))) {
        // Aynı ad önerilerde varsa onun yazımını kullan ("deniz" yazdın, önceden "Deniz" varsa "Deniz")
        const existing = suggestions.find((s) => normalize(s) === normalize(name));
        next.push(existing ?? name);
      }
    }
    onChange(next);
  }

  function handleChangeText(newText: string) {
    if (newText.includes(',')) {
      // Virgülden öncesini çip yap, sonrası yazılmaya devam etsin
      const parts = newText.split(',');
      const rest = parts.pop() ?? '';
      addChips(parts.join(','));
      setText(rest);
    } else {
      setText(newText);
    }
  }

  function handleSubmit() {
    if (text.trim()) {
      addChips(text);
      setText('');
    }
  }

  function remove(index: number) {
    onChange(values.filter((_, i) => i !== index));
  }

  // Yazılan metinle eşleşen, henüz eklenmemiş en fazla 5 öneri
  const query = normalize(text);
  const visibleSuggestions = query
    ? suggestions
        .filter((s) => normalize(s).includes(query))
        .filter((s) => !values.some((v) => normalize(v) === normalize(s)))
        .slice(0, 5)
    : [];

  return (
    <View style={styles.container}>
      <View style={styles.box}>
        {values.map((value, index) => (
          <View key={value} style={styles.chip}>
            <Text style={styles.chipText}>{value}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${value} kaldır`}
              hitSlop={8}
              onPress={() => remove(index)}>
              <Ionicons name="close" size={14} color={colors.text} />
            </Pressable>
          </View>
        ))}
        <TextInput
          value={text}
          onChangeText={handleChangeText}
          onSubmitEditing={handleSubmit}
          onBlur={handleSubmit}
          submitBehavior="submit" // Enter'a basınca klavye kapanmasın, yazmaya devam edilsin
          returnKeyType="done"
          placeholder={values.length === 0 ? placeholder : 'Ekle…'}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={maxLength}
          style={styles.input}
        />
      </View>

      {visibleSuggestions.length > 0 && (
        <View style={styles.suggestions}>
          {visibleSuggestions.map((s) => (
            <Pressable
              key={s}
              onPress={() => {
                addChips(s);
                setText('');
              }}
              style={styles.suggestion}>
              <Ionicons name="add" size={14} color={colors.primary} />
              <Text style={styles.suggestionText}>{s}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  box: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    fontSize: fontSize.caption,
    color: colors.text,
  },
  input: {
    flexGrow: 1,
    minWidth: 100,
    paddingVertical: 8,
    paddingHorizontal: 4,
    fontSize: fontSize.body,
    color: colors.text,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  suggestionText: {
    fontSize: fontSize.caption,
    color: colors.primary,
  },
});
