import { ASSET_BY_ID } from '@/mocks/assets';
import type { AssetId } from '@/types/market';

/**
 * Logos oficiales de las empresas, provistos por el proveedor de datos.
 *
 * Backend: GET /logos/:assetId → 200 { url: string } | 404
 *   El backend consulta al proveedor con SU API key (ej. Finnhub `stock/profile2` → campo `logo`,
 *   o Polygon `reference/tickers/{ticker}` → `branding.icon_url`), cachea el resultado (los logos casi no cambian)
 *   y devuelve una URL lista para mostrar. Así la key nunca viaja en la app y se respeta la licencia del proveedor.
 *
 * - CEDEAR → usa el logo de su acción subyacente (el CEDEAR de Apple muestra el logo de Apple).
 * - Si no hay logo (frecuente en acciones de BYMA), la app muestra las iniciales con color.
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL;

const cache = new Map<AssetId, string | null>(); // null = ya se consultó y no hay logo
const inflight = new Map<AssetId, Promise<string | null>>();
const listeners = new Map<AssetId, Set<(url: string | null) => void>>();

/** El CEDEAR comparte logo con su subyacente → una sola consulta para ambos. */
export const logoKey = (id: AssetId): AssetId => {
  const m = ASSET_BY_ID[id];
  return m?.type === 'CEDEAR' ? m.underlyingId : id;
};

export const getCachedLogo = (id: AssetId) => cache.get(logoKey(id));

export function fetchLogo(id: AssetId): Promise<string | null> {
  const key = logoKey(id);
  if (cache.has(key)) return Promise.resolve(cache.get(key)!);
  if (inflight.has(key)) return inflight.get(key)!;

  const meta = ASSET_BY_ID[key];
  const p = (async () => {
    if (meta?.logoUrl) return meta.logoUrl; // logo ya incluido en los metadatos del activo
    if (!API_URL) return null; // modo mock: sin backend no hay logos → iniciales
    try {
      const res = await fetch(`${API_URL}/logos/${encodeURIComponent(key)}`);
      if (!res.ok) return null;
      return ((await res.json()) as { url?: string }).url ?? null;
    } catch {
      return null; // sin conexión: reintenta la próxima vez que se monte
    }
  })().then((url) => {
    cache.set(key, url);
    inflight.delete(key);
    listeners.get(key)?.forEach((l) => l(url));
    return url;
  });

  inflight.set(key, p);
  return p;
}

export function onLogo(id: AssetId, l: (url: string | null) => void) {
  const key = logoKey(id);
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(l);
  return () => {
    listeners.get(key)?.delete(l);
  };
}
