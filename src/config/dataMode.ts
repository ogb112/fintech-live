import { ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId } from '@/types/market';

/**
 * Modo de datos de la app:
 *  - 'live': hay clave de Finnhub → EE. UU. real, dólares reales, CEDEARs calculados, BYMA simulado.
 *  - 'ws':   feed propio por WebSocket (relay).
 *  - 'mock': todo simulado.
 * La clave se carga en Vercel como EXPO_PUBLIC_FINNHUB_KEY (se incrusta al compilar).
 */
export const FINNHUB_KEY = (process.env.EXPO_PUBLIC_FINNHUB_KEY ?? '').trim();
export const DATA_MODE: 'live' | 'ws' | 'mock' = FINNHUB_KEY
  ? 'live'
  : process.env.EXPO_PUBLIC_DATA_SOURCE === 'ws'
    ? 'ws'
    : 'mock';
export const IS_LIVE = DATA_MODE === 'live';

/** Base de las funciones /api: relativa en la web; absoluta en el celular. */
export const API_BASE = typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
  ? ''
  : process.env.EXPO_PUBLIC_SITE_URL ?? 'https://fintech-live.vercel.app';

export type PriceSource = 'live' | 'calc' | 'sim';

/**
 * De dónde sale el precio de cada activo. Solo se marca como real/calculado si la cotización
 * real llegó de verdad (store.real); si la clave falla, sigue figurando como simulado.
 */
export function priceSource(id: AssetId): PriceSource {
  if (!IS_LIVE) return 'sim';
  const t = ASSET_BY_ID[id]?.type;
  if (t === 'AR_STOCK') return 'sim';
  if (!useMarketStore.getState().real[id]) return 'sim';
  return t === 'US_STOCK' ? 'live' : 'calc';
}

export const SOURCE_LABEL: Record<PriceSource, string> = {
  live: 'Precio real · Finnhub',
  calc: 'Precio calculado: acción real × CCL real ÷ ratio',
  sim: 'Precio simulado',
};
