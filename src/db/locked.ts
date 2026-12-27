import type { MemoryListItem } from './memories';

/** Kilitliyken listelerde ve haritada gösterilecek hâl: fotoğraf, başlık ve ayrıntılar yok. */
export type Masked = { masked?: boolean };

export const isLocked = (memory: { is_locked: number }) => memory.is_locked === 1;

export function maskLocked<T extends MemoryListItem>(memories: T[], unlocked: boolean) {
  return memories.map((memory): T & Masked => {
    if (unlocked || !isLocked(memory)) return memory;
    const hidden = {
      ...memory,
      title: 'Kilitli anı',
      note: null,
      place_name: null,
      emotion: null,
      cover_path: null,
      masked: true,
    };
    // Arama listesinde ek alanlar da var; kilitli anı aramayla ya da filtreyle ele verilmesin
    if ('text' in hidden) Object.assign(hidden, { text: '', tags: [], people: [] });
    return hidden;
  });
}
