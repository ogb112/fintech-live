import { API_BASE } from '@/config/api';
import { IS_LIVE } from '@/config/dataMode';
import { ASSET_BY_ID, CORE_US_TICKERS, registerAssets } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId, AssetMeta, PriceTick, Quote } from '@/types/market';

/**
 * Universo completo desde IOL (solo lectura) vía /api/universe:
 *  - Acciones argentinas (panel general) y CEDEARs: cada 10 s.
 *  - Acciones de EE. UU. (NYSE/NASDAQ): cada 30 s.
 * La primera respuesta registra los activos nuevos; las siguientes actualizan precios en un solo lote.
 * Si IOL no está configurado o rechaza el login, se detiene y la app sigue con su lista base.
 */
type Kind = 'AR' | 'CEDEAR' | 'US';
type Row = [string, string, string, number, number | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null];

const EVERY: Record<Kind, number> = { AR: 10_000, CEDEAR: 10_000, US: 30_000 };
const timers: ReturnType<typeof setInterval>[] = [];
let fails = 0;
let stopped = false;

const idOf = (kind: Kind, sym: string): AssetId => (kind === 'AR' ? `BA:${sym}` : kind === 'CEDEAR' ? `CEDEAR:${sym}` : `US:${sym}`);

function metaOf(kind: Kind, [sym, name, market]: Row): AssetMeta {
  const id = idOf(kind, sym);
  if (kind === 'AR') return { id, ticker: sym, name, type: 'AR_STOCK', exchange: 'BYMA', currency: 'ARS', panel: 'GENERAL' };
  if (kind === 'CEDEAR')
    return { id, ticker: sym, name: name.replace(/^cedears?\s+/i, ''), type: 'CEDEAR', exchange: 'BYMA', currency: 'ARS', underlyingId: `US:${sym}` };
  return { id, ticker: sym, name, type: 'US_STOCK', exchange: market === 'NASDAQ' ? 'NASDAQ' : 'NYSE', currency: 'USD' };
}

async function poll(kind: Kind) {
  if (stopped) return;
  const store = useMarketStore.getState();
  try {
    const r = await fetch(`${API_BASE}/api/universe?type=${kind}`);
    const j = (await r.json()) as { ok: boolean; reason?: string; rows?: Row[] };
    if (!j.ok || !j.rows) {
      if (j.reason === 'not_configured' || j.reason === 'auth_failed') stopUniverseFeed(); // no insistir
      if (++fails >= 3) store.setArLive(false);
      return;
    }
    fails = 0;
    if (!store.arLive) store.setArLive(true);

    const added = registerAssets(j.rows.map((row) => metaOf(kind, row)).filter((m) => !ASSET_BY_ID[m.id]));
    const s = useMarketStore.getState();
    const now = Date.now();
    const seeds: Record<AssetId, Partial<Quote>> = {};
    const patches: Record<AssetId, Partial<Quote>> = {};
    const ticks: PriceTick[] = [];

    for (const row of j.rows) {
      const [sym, , , last, prev, open, high, low, vol, bid, ask, bidSize, askSize] = row;
      // Los activos núcleo de EE. UU. los maneja Finnhub en tiempo real cuando hay clave.
      if (kind === 'US' && IS_LIVE && CORE_US_TICKERS.has(sym)) continue;
      const id = idOf(kind, sym);
      const book = { bid: bid ?? undefined, ask: ask ?? undefined, bidSize: bidSize ?? undefined, askSize: askSize ?? undefined };
      if (!s.iol[id]) {
        seeds[id] = {
          price: last,
          prevClose: prev ?? last,
          open: open ?? prev ?? last,
          high: Math.max(high ?? last, last),
          low: Math.min(low ?? last, last),
          volume: vol ?? NaN,
          lastTickAt: now,
          ...book,
        };
        continue;
      }
      const q = s.quotes[id];
      if (!q) continue;
      patches[id] = {
        ...book,
        ...(vol != null && { volume: vol }),
        ...(prev != null && { prevClose: prev }),
        ...(high != null && { high: Math.max(high, q.high) }),
        ...(low != null && { low: Math.min(low, q.low) }),
      };
      if (last !== q.price) ticks.push({ assetId: id, price: last, size: 0, timestamp: now, source: 'poll' });
    }
    s.applyIolBatch({ seeds, patches, ticks, newAssets: added > 0 });
  } catch {
    if (++fails >= 3) store.setArLive(false);
  }
}

export function startUniverseFeed() {
  if (timers.length || stopped) return;
  (['AR', 'CEDEAR', 'US'] as Kind[]).forEach((k, i) => {
    setTimeout(() => poll(k), i * 400); // escalonado para no pedir todo junto
    timers.push(setInterval(() => poll(k), EVERY[k]));
  });
}

export function stopUniverseFeed() {
  stopped = true;
  timers.forEach(clearInterval);
  timers.length = 0;
}
