import { EmptyState } from '@/components/EmptyState';

// 🔍 Arama sekmesi. Gün 8'de filtreler ve arama gelecek.
export default function SearchScreen() {
  return (
    <EmptyState
      icon="search-outline"
      title="Anılarında ara"
      description="Etikete, kişiye ya da duyguya göre."
    />
  );
}
