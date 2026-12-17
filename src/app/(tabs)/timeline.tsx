import { EmptyState } from '@/components/EmptyState';

// 📅 Zaman çizelgesi sekmesi. Gün 2'de basit liste, Gün 5'te tam hali gelecek.
export default function TimelineScreen() {
  return (
    <EmptyState
      icon="calendar-outline"
      title="Henüz anı yok"
      description="Eklediğin anılar burada tarih sırasıyla dizilecek."
    />
  );
}
