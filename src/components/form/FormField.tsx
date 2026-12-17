import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/theme';

type Props = {
  label: string;
  required?: boolean;
  /** Alanın sağ üstünde küçük ek bilgi (ör. "(fotoğraftan)") */
  hint?: string;
  error?: string;
  children: ReactNode;
};

// Her form alanının ortak çerçevesi: üstte etiket, ortada içerik, altta (varsa) kırmızı hata mesajı.
export function FormField({ label, required, hint, error, children }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  label: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  required: {
    color: colors.primary,
  },
  hint: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
  error: {
    fontSize: fontSize.caption,
    color: '#C0392B',
  },
});
