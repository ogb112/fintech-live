import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AssetId } from '@/types/market';

/**
 * Favoritos del usuario.
 * - Persistidos en el dispositivo (AsyncStorage) → funciona sin login y sin conexión.
 * - Cada cambio local actualiza `updatedAt`; el servicio watchlistSync lo usa para sincronizar
 *   con el servidor (última escritura gana).
 * - Guarda solo IDs y orden: los precios siempre vienen del stream.
 */
export type SyncStatus = 'local-only' | 'synced' | 'pending' | 'syncing' | 'error';

interface WatchlistState {
  ids: AssetId[];
  updatedAt: number; // última modificación (local o del servidor)
  syncedAt: number | null; // última vez que el servidor confirmó este estado
  syncStatus: SyncStatus;

  has: (id: AssetId) => boolean;
  toggle: (id: AssetId) => boolean; // true si quedó agregado
  add: (id: AssetId) => void;
  remove: (id: AssetId) => void;
  setOrder: (ids: AssetId[]) => void; // drag & drop
  /** Aplica la versión del servidor sin marcarla como cambio local. */
  applyRemote: (ids: AssetId[], updatedAt: number) => void;
  setSync: (s: Partial<Pick<WatchlistState, 'syncStatus' | 'syncedAt'>>) => void;
}

const DEFAULT_IDS: AssetId[] = ['CEDEAR:AAPL', 'BA:GGAL', 'US:MELI', 'CEDEAR:SPY'];

const local = (ids: AssetId[]) => ({ ids, updatedAt: Date.now() });

export const useWatchlistStore = create<WatchlistState>()(
  persist(
    (set, get) => ({
      ids: DEFAULT_IDS,
      updatedAt: 0, // 0 = nunca modificada → si el servidor tiene algo, gana el servidor
      syncedAt: null,
      syncStatus: 'local-only',

      has: (id) => get().ids.includes(id),
      toggle: (id) => {
        const added = !get().ids.includes(id);
        set((s) => local(added ? [...s.ids, id] : s.ids.filter((x) => x !== id)));
        return added;
      },
      add: (id) => set((s) => (s.ids.includes(id) ? s : local([...s.ids, id]))),
      remove: (id) => set((s) => local(s.ids.filter((x) => x !== id))),
      setOrder: (ids) => set(local(ids)),
      applyRemote: (ids, updatedAt) => set({ ids, updatedAt, syncedAt: updatedAt, syncStatus: 'synced' }),
      setSync: (s) => set(s),
    }),
    {
      name: 'watchlist-v2',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ ids: s.ids, updatedAt: s.updatedAt, syncedAt: s.syncedAt }),
      // Migra la lista guardada por la versión anterior (solo tenía ids).
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as { ids?: AssetId[] };
        return version < 2 ? { ids: p.ids ?? DEFAULT_IDS, updatedAt: Date.now(), syncedAt: null } : (persisted as object);
      },
    },
  ),
);

/** Hook reactivo para la estrella (re-renderiza solo si cambia este activo). */
export const useIsFavorite = (id: AssetId) => useWatchlistStore((s) => s.ids.includes(id));
