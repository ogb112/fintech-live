import { REALTIME } from '@/config/markets';
import { LIVE_NEWS_POOL } from '@/mocks/news';
import { ASSET_BY_ID, INITIAL_CCL, INITIAL_COUNTRY_RISK, INITIAL_MEP, INITIAL_QUOTES, PREV_CLOSE_FX } from '@/mocks/assets';
import type { AssetId, CedearMeta, FxRate } from '@/types/market';
import { randn, round } from '@/utils/random';
import { BaseRealtimeClient } from './RealtimeClient';

/**
 * Simulador realista de WebSocket.
 * - Cada 1,5 s emite ticks para los activos suscriptos.
 * - Precios: random walk geométrico (GBM) con volatilidad por tipo de activo.
 * - CEDEARs: NO son un random walk independiente; se derivan de (precio USD del subyacente × CCL / ratio)
 *   más una prima/descuento que fluctúa, igual que en el mercado real.
 * - No todos los activos operan en todos los intervalos (prob. de "sin operación"), como en un feed real.
 * - Simula latencia de red variable y una desconexión ocasional con reconexión.
 */
const ANNUAL_VOL: Record<string, number> = { US_STOCK: 0.28, AR_STOCK: 0.55, CEDEAR: 0.3 };
const SECONDS_PER_YEAR = 252 * 6.5 * 3600;

export class MockRealtimeClient extends BaseRealtimeClient {
  private timer: ReturnType<typeof setInterval> | null = null;
  private subs = new Set<AssetId>();
  private prices = new Map<AssetId, number>(Object.entries(INITIAL_QUOTES).map(([k, v]) => [k, v.price]));
  private premium = new Map<AssetId, number>(); // prima de cada CEDEAR (fracción)
  private ccl = INITIAL_CCL.sell;
  private mep = INITIAL_MEP.sell;
  private riesgo = INITIAL_COUNTRY_RISK.value;
  private seq = 0;

  connect() {
    if (this.timer) return;
    this.emit({ type: 'status', status: 'connecting' });
    setTimeout(() => {
      this.emit({ type: 'status', status: 'open' });
      this.timer = setInterval(() => this.step(), REALTIME.MOCK_TICK_INTERVAL_MS);
    }, 400);
  }

  disconnect() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.emit({ type: 'status', status: 'closed' });
  }

  subscribe(ids: AssetId[]) {
    ids.forEach((id) => {
      this.subs.add(id);
      const meta = ASSET_BY_ID[id];
      if (meta?.type === 'CEDEAR') this.subs.add(meta.underlyingId); // necesitamos el subyacente para derivar
    });
  }

  unsubscribe(ids: AssetId[]) {
    ids.forEach((id) => this.subs.delete(id));
  }

  // ───────────────────────────────────────────────

  private walk(price: number, annualVol: number) {
    const dt = REALTIME.MOCK_TICK_INTERVAL_MS / 1000 / SECONDS_PER_YEAR;
    // Volatilidad "intradiaria" amplificada ×8 para que el demo se vea vivo.
    const sigma = annualVol * 8;
    return price * Math.exp(-0.5 * sigma * sigma * dt + sigma * Math.sqrt(dt) * randn());
  }

  private step() {
    // 1) Desconexión ocasional (~1 cada 5 min) para probar la UI de reconexión.
    if (Math.random() < 0.005) {
      this.emit({ type: 'status', status: 'reconnecting' });
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      setTimeout(() => this.connect(), 2500);
      return;
    }

    const now = Date.now();

    // 2) Dólares y riesgo país.
    this.ccl = this.walk(this.ccl, 0.12);
    this.mep = this.walk(this.mep, 0.1);
    this.riesgo = Math.max(300, this.riesgo + randn() * 1.2);
    this.emitFx('CCL', this.ccl, PREV_CLOSE_FX.CCL, now);
    this.emitFx('MEP', this.mep, PREV_CLOSE_FX.MEP, now);
    this.emit({
      type: 'country-risk',
      value: { value: Math.round(this.riesgo), change: Math.round(this.riesgo - INITIAL_COUNTRY_RISK.value), updatedAt: now },
    });

    // 3) Noticia de último momento ocasional (~1 cada 45 s).
    if (Math.random() < REALTIME.MOCK_TICK_INTERVAL_MS / 45_000) {
      const base = LIVE_NEWS_POOL[Math.floor(Math.random() * LIVE_NEWS_POOL.length)];
      const id = `live-${now}`;
      this.emit({ type: 'news', item: { ...base, id, publishedAt: now, url: `https://example.com/${id}` } });
    }

    // 4) Subyacentes y acciones locales primero; CEDEARs al final (dependen de los anteriores).
    const rank = (id: AssetId) => (ASSET_BY_ID[id]?.type === 'CEDEAR' ? 1 : 0);
    const ordered = [...this.subs].sort((a, b) => rank(a) - rank(b));

    for (const id of ordered) {
      const meta = ASSET_BY_ID[id];
      if (!meta) continue;
      if (Math.random() > 0.85) continue; // sin operaciones en este intervalo

      const prev = this.prices.get(id);
      if (prev == null) continue; // activo agregado desde IOL: no tiene precio de ejemplo
      if (meta.type === 'CEDEAR' && (!meta.ratio || this.prices.get(meta.underlyingId) == null)) continue;
      let next = meta.type === 'CEDEAR' ? this.cedearPrice(meta) : this.walk(prev, ANNUAL_VOL[meta.type]);

      next = round(next, meta.currency === 'ARS' && next > 1000 ? 1 : 2);
      this.prices.set(id, next);

      const spread = meta.currency === 'ARS' ? 0.003 : 0.0004;
      const size = Math.max(1, Math.round(Math.abs(randn()) * (meta.currency === 'USD' ? 900 : 1500)));

      const latency = 20 + Math.random() * 180; // jitter de red
      const tick = {
        assetId: id,
        price: next,
        size,
        timestamp: now,
        bid: round(next * (1 - spread / 2), 2),
        ask: round(next * (1 + spread / 2), 2),
        bidSize: Math.round(100 + Math.random() * 900),
        askSize: Math.round(100 + Math.random() * 900),
        seq: ++this.seq,
        source: 'mock' as const,
      };
      setTimeout(() => this.emit({ type: 'tick', tick }), latency);
    }
  }

  private cedearPrice(meta: CedearMeta) {
    const underlying = this.prices.get(meta.underlyingId)!;
    const p = (this.premium.get(meta.id) ?? 0.004) + randn() * 0.0006; // prima ~0,4 % con ruido
    const bounded = Math.max(-0.02, Math.min(0.02, p));
    this.premium.set(meta.id, bounded);
    return ((underlying * this.ccl * meta.ratio!.shares) / meta.ratio!.cedears) * (1 + bounded);
  }

  private emitFx(kind: FxRate['kind'], sell: number, base: number, now: number) {
    this.emit({
      type: 'fx',
      rate: { kind, sell: round(sell), buy: round(sell * 0.995), changePct: ((sell - base) / base) * 100, updatedAt: now },
    });
  }
}
