import { API_BASE } from '@/config/api';
import type { Candle, ChartPoint, Timeframe } from '@/types/market';
import { randn, round } from '@/utils/random';

/**
 * Historial de precios. En producción: GET /history/:id?tf=1M (velas del proveedor, cacheadas en backend).
 * Acá se genera un random walk "hacia atrás" que termina exactamente en el precio actual,
 * para que el gráfico histórico empalme con la cotización en vivo.
 */
const TF_CONFIG: Record<Exclude<Timeframe, '1D'>, { bars: number; stepMs: number; vol: number }> = {
  '1S': { bars: 5 * 26, stepMs: 15 * 60_000, vol: 0.004 },
  '1M': { bars: 22, stepMs: 86_400_000, vol: 0.016 },
  '6M': { bars: 126, stepMs: 86_400_000, vol: 0.016 },
  '1A': { bars: 52, stepMs: 7 * 86_400_000, vol: 0.035 },
  '5A': { bars: 60, stepMs: 30 * 86_400_000, vol: 0.07 },
};

export async function getHistory(lastPrice: number, tf: Exclude<Timeframe, '1D'>): Promise<Candle[]> {
  await new Promise((r) => setTimeout(r, 250)); // latencia simulada
  const { bars, stepMs, vol } = TF_CONFIG[tf];
  const now = Date.now();
  const candles: Candle[] = [];
  let close = lastPrice;

  for (let i = 0; i < bars; i++) {
    const open = close / Math.exp(vol * randn());
    const high = Math.max(open, close) * (1 + Math.abs(randn()) * vol * 0.4);
    const low = Math.min(open, close) * (1 - Math.abs(randn()) * vol * 0.4);
    candles.unshift({ timestamp: now - i * stepMs, open: round(open), high: round(high), low: round(low), close: round(close) });
    close = open;
  }
  return candles;
}

/** Puntos intradiarios previos para que el gráfico 1D no arranque vacío. */
export function seedIntraday(prevClose: number, current: number, points = 120): ChartPoint[] {
  const now = Date.now();
  const out: ChartPoint[] = [];
  for (let i = 0; i <= points; i++) {
    const t = i / points;
    // Puente browniano: arranca en prevClose y termina en current.
    const noise = randn() * prevClose * 0.0025 * Math.sqrt(t * (1 - t));
    out.push({ timestamp: now - (points - i) * 60_000, value: round(prevClose + (current - prevClose) * t + noise) });
  }
  out[out.length - 1].value = current;
  return out;
}

/** Agrupa ticks en velas (para ver 1D en modo velas). */
export function aggregateCandles(points: ChartPoint[], bucketMs: number): Candle[] {
  const map = new Map<number, Candle>();
  for (const p of points) {
    const key = Math.floor(p.timestamp / bucketMs) * bucketMs;
    const c = map.get(key);
    if (!c) map.set(key, { timestamp: key, open: p.value, high: p.value, low: p.value, close: p.value });
    else {
      c.high = Math.max(c.high, p.value);
      c.low = Math.min(c.low, p.value);
      c.close = p.value;
    }
  }
  return [...map.values()];
}

/** Días de historial a pedir por temporalidad (IOL entrega una barra diaria). */
const TF_DAYS: Record<Exclude<Timeframe, '1D'>, number> = { '1S': 10, '1M': 35, '6M': 190, '1A': 370, '5A': 1830 };

/** Historial diario real de BYMA desde /api/ar-bars (IOL). null si no hay datos. */
export async function getRealHistory(ticker: string, tf: Exclude<Timeframe, '1D'>, market: 'BCBA' | 'NYSE' | 'NASDAQ' = 'BCBA'): Promise<Candle[] | null> {
  try {
    const r = await fetch(`${API_BASE}/api/ar-bars?symbol=${encodeURIComponent(ticker)}&days=${TF_DAYS[tf]}&market=${market}`);
    const j = (await r.json()) as { ok: boolean; bars: { t: number; o: number; h: number; l: number; c: number; v?: number }[] };
    if (!j.ok || j.bars.length < 2) return null;
    let bars = j.bars;
    if (tf === '1S') bars = bars.slice(-5);
    // 5 años de barras diarias son ~1.250 puntos: se agrupan por semana para que el gráfico se lea.
    if (tf === '5A') {
      const wk = new Map<number, Candle>();
      for (const b of bars) {
        const k = Math.floor(b.t / (7 * 86_400_000));
        const c = wk.get(k);
        if (!c) wk.set(k, { timestamp: b.t, open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v });
        else Object.assign(c, { high: Math.max(c.high, b.h), low: Math.min(c.low, b.l), close: b.c });
      }
      return [...wk.values()];
    }
    return bars.map((b) => ({ timestamp: b.t, open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v }));
  } catch {
    return null;
  }
}
