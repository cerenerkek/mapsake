import { EmptyState } from '@/components/EmptyState';

// 👤 Profil sekmesi. Gün 6'da giriş ve bulut yedeği gelecek.
export default function ProfileScreen() {
  return (
    <EmptyState
      icon="person-outline"
      title="Profil"
      description="Giriş ve bulut yedeği burada olacak."
    />
  );
}
