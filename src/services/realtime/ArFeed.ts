import { API_BASE } from '@/config/api';
import { ASSETS } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId, Quote } from '@/types/market';

/**
 * Feed de BYMA vía /api/ar-quotes (IOL, solo lectura): acciones locales y CEDEARs con su precio real.
 * Consulta cada 5 s (el servidor cachea 4 s). Si IOL no está configurado o falla, no hace nada
 * y la app sigue con simulados / calculados, etiquetados como tales.
 */
const POLL_MS = 5_000;
const BYMA = ASSETS.filter((a) => a.type === 'AR_STOCK' || a.type === 'CEDEAR');
const ID_BY_TICKER = new Map<string, AssetId>(BYMA.map((a) => [a.ticker, a.id]));
const SYMBOLS = BYMA.map((a) => a.ticker).join(',');

type ArQuote = {
  price: number;
  open: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  volume: number | null;
  lastUpdated: string | null;
  bid?: number | null;
  ask?: number | null;
  bidSize?: number | null;
  askSize?: number | null;
};

let timer: ReturnType<typeof setInterval> | null = null;
let fails = 0;

async function poll() {
  const store = useMarketStore.getState();
  try {
    const r = await fetch(`${API_BASE}/api/ar-quotes?symbols=${SYMBOLS}`);
    const j = (await r.json()) as { ok: boolean; reason?: string; quotes: Record<string, ArQuote> };
    if (!j.ok) {
      // Sin credenciales o credenciales rechazadas: no insistir (evita bloquear la cuenta de IOL).
      if (j.reason === 'not_configured' || j.reason === 'auth_failed') stop();
      if (++fails >= 3) store.setArLive(false);
      return;
    }
    fails = 0;
    if (!store.arLive) store.setArLive(true);

    const now = Date.now();
    const ticks = [];
    for (const [ticker, q] of Object.entries(j.quotes)) {
      const id = ID_BY_TICKER.get(ticker);
      if (!id || !q.price) continue;
      const ts = (q.lastUpdated && Date.parse(q.lastUpdated)) || now;
      const book: Partial<Quote> = {
        bid: q.bid ?? undefined,
        ask: q.ask ?? undefined,
        bidSize: q.bidSize ?? undefined,
        askSize: q.askSize ?? undefined,
      };
      const s = useMarketStore.getState();
      if (!s.iol[id]) {
        // Primera vez: reemplaza el dato de ejemplo por la cotización real completa.
        s.seedQuote(id, {
          price: q.price,
          prevClose: q.prevClose ?? q.price,
          open: q.open ?? q.prevClose ?? q.price,
          high: Math.max(q.high ?? q.price, q.price),
          low: Math.min(q.low ?? q.price, q.price),
          volume: q.volume ?? NaN,
          lastTickAt: ts,
          ...book,
        });
        useMarketStore.getState().markIol(id);
        continue;
      }
      const prev = s.quotes[id];
      s.patchQuote(id, {
        ...book,
        ...(q.high != null && { high: Math.max(q.high, prev.high) }),
        ...(q.low != null && { low: Math.min(q.low, prev.low) }),
        ...(q.volume != null && { volume: q.volume }),
        ...(q.prevClose != null && { prevClose: q.prevClose }),
      });
      if (q.price !== prev.price) ticks.push({ assetId: id, price: q.price, size: 0, timestamp: ts, source: 'poll' as const });
    }
    if (ticks.length) useMarketStore.getState().applyTicks(ticks);
  } catch {
    if (++fails >= 3) store.setArLive(false);
  }
}

export function startArFeed() {
  if (timer) return;
  poll();
  timer = setInterval(poll, POLL_MS);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}
