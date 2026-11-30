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
