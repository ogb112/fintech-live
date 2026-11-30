import { AppState } from 'react-native';
import { ASSET_BY_ID } from '@/mocks/assets';
import { getAccessToken, onAuthChange } from '@/services/auth/session';
import { useWatchlistStore } from '@/store/useWatchlistStore';
import type { AssetId } from '@/types/market';

/**
 * Sincronización de la Watchlist con el servidor (multi-dispositivo).
 *
 * Contrato del backend:
 *   GET  /me/watchlist            → 200 { ids: string[], updatedAt: number }   (404 si nunca se guardó)
 *   PUT  /me/watchlist            ← { ids, updatedAt, baseUpdatedAt }
 *                                 → 200 { ids, updatedAt }
 *                                 → 409 { ids, updatedAt }  si el servidor tiene una versión más nueva
 *   Header: Authorization: Bearer <token>
 *
 * Estrategia:
 *  - Local-first: la UI cambia al instante; el envío al servidor va con debounce de 800 ms.
 *  - Conflictos: gana la última escritura (updatedAt). Suficiente para una lista de favoritos;
 *    no justifica un merge más complejo.
 *  - Sin conexión: queda "pendiente" y se reintenta al volver la app a primer plano o en el próximo cambio.
 *  - Sin login o sin API_URL: no hace nada (estado "solo en este dispositivo").
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL;
const DEBOUNCE_MS = 800;

type Remote = { ids: AssetId[]; updatedAt: number };

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let started = false;

const store = () => useWatchlistStore.getState();
/** Descarta IDs que la app no conoce (activo deslistado, versión vieja de la app). */
const clean = (ids: AssetId[]) => ids.filter((id) => ASSET_BY_ID[id]);

/** Sin backend configurado o sin login → la lista vive solo en el dispositivo. */
async function canSync() {
  return !!API_URL && !!(await getAccessToken());
}

async function authedFetch(path: string, init?: RequestInit) {
  const token = await getAccessToken();
  if (!token || !API_URL) return null;
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...init?.headers },
  });
}

/** Trae la versión del servidor y resuelve contra la local. */
export async function pullWatchlist() {
  if (!(await canSync())) return store().setSync({ syncStatus: 'local-only' });
  try {
    store().setSync({ syncStatus: 'syncing' });
    const res = await authedFetch('/me/watchlist');
    if (!res) return store().setSync({ syncStatus: 'local-only' });

    if (res.status === 404) return pushNow(); // primera vez: subimos lo local
    if (!res.ok) throw new Error(String(res.status));

    const remote = (await res.json()) as Remote;
    const { updatedAt, syncedAt } = store();
    if (remote.updatedAt > updatedAt) store().applyRemote(clean(remote.ids), remote.updatedAt);
    else if (updatedAt > (syncedAt ?? 0)) await pushNow(); // hay cambios locales sin subir
    else store().setSync({ syncStatus: 'synced' });
  } catch {
    store().setSync({ syncStatus: 'error' });
  }
}

async function pushNow() {
  if (!(await canSync())) return store().setSync({ syncStatus: 'local-only' });
  const { ids, updatedAt, syncedAt } = store();
  try {
    store().setSync({ syncStatus: 'syncing' });
    const res = await authedFetch('/me/watchlist', {
      method: 'PUT',
      body: JSON.stringify({ ids, updatedAt, baseUpdatedAt: syncedAt }),
    });
    if (!res) return store().setSync({ syncStatus: 'local-only' });

    if (res.status === 409) {
      // Otro dispositivo guardó algo más nuevo → aplicamos esa versión.
      const remote = (await res.json()) as Remote;
      return store().applyRemote(clean(remote.ids), remote.updatedAt);
    }
    if (!res.ok) throw new Error(String(res.status));

    const saved = (await res.json()) as Remote;
    // Si el usuario siguió editando mientras se enviaba, queda pendiente para el próximo envío.
    if (store().updatedAt === updatedAt) store().setSync({ syncStatus: 'synced', syncedAt: saved.updatedAt });
  } catch {
    store().setSync({ syncStatus: 'pending' }); // sin conexión: se reintenta luego
  }
}

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, DEBOUNCE_MS);
}

/** Llamar una vez al iniciar la app. */
export function startWatchlistSync() {
  if (started) return;
  started = true;

  // Cambios locales (ids/updatedAt) → envío con debounce. Ignora cambios que solo tocan el estado de sync.
  useWatchlistStore.subscribe((s, prev) => {
    if (s.updatedAt !== prev.updatedAt && s.updatedAt !== s.syncedAt) {
      if (API_URL) store().setSync({ syncStatus: 'pending' });
      schedulePush();
    }
  });

  AppState.addEventListener('change', (st) => st === 'active' && pullWatchlist());
  onAuthChange((token) => (token ? pullWatchlist() : store().setSync({ syncStatus: 'local-only', syncedAt: null })));

  // Esperar a que AsyncStorage cargue la lista guardada antes del primer pull.
  if (useWatchlistStore.persist.hasHydrated()) pullWatchlist();
  else useWatchlistStore.persist.onFinishHydration(() => pullWatchlist());
}
