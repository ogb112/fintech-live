import { API_BASE } from '@/config/api';
import { FINNHUB_KEY } from '@/config/dataMode';
import { REALTIME } from '@/config/markets';
import { ASSETS, ASSET_BY_ID, CORE_US_TICKERS } from '@/mocks/assets';
import type { AssetId, CedearMeta, Quote } from '@/types/market';
import { MockRealtimeClient } from './MockRealtimeClient';
import { BaseRealtimeClient } from './RealtimeClient';

/**
 * Datos reales con fuentes gratuitas:
 *  - Acciones de EE. UU.: WebSocket de Finnhub (trades en tiempo real) + /api/quotes para la foto inicial.
 *  - Dólar MEP / CCL y riesgo país: /api/fx (DolarApi + ArgentinaDatos), cada 60 s.
 *  - CEDEARs: precio CALCULADO = acción real × CCL real × (acciones / CEDEARs). Se recalcula con cada tick o cambio del CCL.
 *  - Acciones de BYMA y noticias: siguen simuladas (no hay fuente gratuita para mostrarlas) y la UI lo indica.
 */
type Snap = { c: number; d: number; dp: number; h: number; l: number; o: number; pc: number; t: number };
type FxResp = {
  mep: { venta: number; compra: number; prev: number | null; updatedAt: string | null } | null;
  ccl: { venta: number; compra: number; prev: number | null; updatedAt: string | null } | null;
  riesgoPais: { valor: number; fecha: string | null } | null;
};

const FLUSH_MS = 1000; // como máximo 1 actualización por segundo y por símbolo
const FX_POLL_MS = 60_000;
const QUOTE_POLL_MS = 15_000; // respaldo REST cuando no hay trades (mercado cerrado / WS caído)
// El plan gratis de Finnhub admite UNA conexión WebSocket por clave: si otro visitante ya la usa, se rechaza.
const MAX_WS_ATTEMPTS = 3;

// Solo los CEDEARs con ratio verificado (núcleo); los demás vienen con precio real de IOL.
const CEDEARS = ASSETS.filter((a): a is CedearMeta & { ratio: NonNullable<CedearMeta['ratio']> } => a.type === 'CEDEAR' && !!a.ratio);
const sym = (id: AssetId) => (id.startsWith('US:') ? id.slice(3) : null);

export class LiveRealtimeClient extends BaseRealtimeClient {
  private mock = new MockRealtimeClient();
  private ws: WebSocket | null = null;
  private attempts = 0;
  private closedByUs = false;
  private timers: ReturnType<typeof setInterval>[] = [];

  private subs = new Set<AssetId>(); // lo que pidió la UI
  private wsSyms = new Set<string>(); // símbolos de EE. UU. suscriptos al WS
  private pending = new Map<string, { price: number; size: number; t: number }>();
  private lastTrade = new Map<string, number>();

  private usPx = new Map<string, number>(); // último precio real por símbolo
  private usSnap = new Map<string, Snap>(); // foto REST por símbolo
  private ccl: { v: number; prev: number | null } | null = null;
  private snapshotted = new Set<AssetId>();

  constructor() {
    super();
    // Del simulador solo se usan las acciones de BYMA y las noticias.
    this.mock.onEvent((e) => {
      if (e.type === 'tick' && ASSET_BY_ID[e.tick.assetId]?.type === 'AR_STOCK') this.emit(e);
      else if (e.type === 'news') this.emit(e);
    });
  }

  connect() {
    this.closedByUs = false;
    this.mock.connect();
    this.openWs();
    this.pollFx();
    this.timers.push(setInterval(() => this.flush(), FLUSH_MS));
    this.timers.push(setInterval(() => this.pollFx(), FX_POLL_MS));
    this.timers.push(setInterval(() => this.pollQuotes(true), QUOTE_POLL_MS));
  }

  disconnect() {
    this.closedByUs = true;
    this.timers.forEach(clearInterval);
    this.timers = [];
    this.ws?.close();
    this.ws = null;
    this.mock.disconnect();
    this.emit({ type: 'status', status: 'closed' });
  }

  subscribe(ids: AssetId[]) {
    const fresh: string[] = [];
    for (const id of ids) {
      this.subs.add(id);
      const m = ASSET_BY_ID[id];
      if (!m) continue;
      if (m.type === 'AR_STOCK') this.mock.subscribe([id]);
      const s = sym(m.type === 'CEDEAR' ? m.underlyingId : id);
      if (s && CORE_US_TICKERS.has(s) && !this.wsSyms.has(s)) {
        this.wsSyms.add(s);
        fresh.push(s);
        this.wsSend('subscribe', s);
      }
    }
    if (fresh.length) this.fetchQuotes(fresh);
  }

  unsubscribe(ids: AssetId[]) {
    ids.forEach((id) => this.subs.delete(id));
    // Se mantienen los símbolos del WS: son pocos y evita reconectar al navegar entre pantallas.
  }

  // ───────────── WebSocket de Finnhub ─────────────
  private openWs() {
    this.emit({ type: 'status', status: this.attempts ? 'reconnecting' : 'connecting' });
    const ws = new WebSocket(`wss://ws.finnhub.io?token=${encodeURIComponent(FINNHUB_KEY)}`);
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      this.emit({ type: 'status', status: 'open' });
      this.wsSyms.forEach((s) => this.wsSend('subscribe', s));
    };
    ws.onmessage = (ev) => {
      let msg: { type?: string; data?: { s: string; p: number; t: number; v: number }[] };
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type !== 'trade' || !msg.data) return;
      for (const tr of msg.data) {
        const cur = this.pending.get(tr.s);
        this.pending.set(tr.s, { price: tr.p, size: (cur?.size ?? 0) + (tr.v || 0), t: tr.t });
      }
    };
    ws.onclose = () => {
      if (this.closedByUs) return;
      if (this.attempts >= MAX_WS_ATTEMPTS) {
        // Sin WebSocket: los precios siguen llegando por /api/quotes (Finnhub) y /api/universe (IOL).
        this.ws = null;
        this.emit({ type: 'status', status: 'open' });
        return;
      }
      const delay = Math.min(REALTIME.RECONNECT_MAX_MS, REALTIME.RECONNECT_BASE_MS * 2 ** this.attempts++) * (0.5 + Math.random());
      this.emit({ type: 'status', status: 'reconnecting' });
      setTimeout(() => !this.closedByUs && this.openWs(), delay);
    };
  }

  private wsSend(type: 'subscribe' | 'unsubscribe', symbol: string) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type, symbol }));
  }

  /** Emite como mucho un tick por segundo y por símbolo (con el volumen acumulado). */
  private flush() {
    if (!this.pending.size) return;
    const batch = [...this.pending.entries()];
    this.pending.clear();
    for (const [s, x] of batch) {
      this.usPx.set(s, x.price);
      this.lastTrade.set(s, Date.now());
      const id = `US:${s}`;
      if (this.snapshotted.has(id)) {
        this.emit({ type: 'tick', tick: { assetId: id, price: x.price, size: x.size, timestamp: x.t || Date.now(), source: 'ws' } });
      }
      this.recalcCedears(s, x.t || Date.now());
    }
  }

  // ───────────── Fotos REST (/api/quotes) ─────────────
  private async fetchQuotes(symbols: string[]) {
    try {
      const r = await fetch(`${API_BASE}/api/quotes?symbols=${symbols.join(',')}`);
      if (!r.ok) return;
      const data = (await r.json()) as Record<string, Snap>;
      for (const [s, q] of Object.entries(data)) {
        this.usSnap.set(s, q);
        const id = `US:${s}`;
        const first = !this.snapshotted.has(id);
        // Si el WS ya trajo un precio más nuevo, ese manda.
        const price = this.usPx.get(s) ?? q.c;
        if (first) {
          this.snapshotted.add(id);
          this.usPx.set(s, price);
          this.emit({
            type: 'snapshot',
            assetId: id,
            quote: { price, prevClose: q.pc, open: q.o || q.pc, high: Math.max(q.h || price, price), low: Math.min(q.l || price, price), volume: NaN, bid: undefined, ask: undefined, lastTickAt: (q.t || 0) * 1000 || Date.now() },
          });
        } else if (!this.usPx.has(s) || q.c !== this.usPx.get(s)) {
          this.usPx.set(s, q.c);
          this.emit({ type: 'tick', tick: { assetId: id, price: q.c, size: 0, timestamp: (q.t || 0) * 1000 || Date.now(), source: 'poll' } });
        }
        this.snapshotCedears(s);
      }
    } catch {
      /* sin conexión: se reintenta en el próximo ciclo */
    }
  }

  /** Respaldo: refresca por REST los símbolos sin trades recientes (mercado cerrado o WS caído). */
  private pollQuotes(onlyStale: boolean) {
    const now = Date.now();
    const list = [...this.wsSyms].filter((s) => !onlyStale || now - (this.lastTrade.get(s) ?? 0) > QUOTE_POLL_MS);
    if (list.length) this.fetchQuotes(list);
  }

  // ───────────── Dólares y riesgo país (/api/fx) ─────────────
  private async pollFx() {
    try {
      const r = await fetch(`${API_BASE}/api/fx`);
      if (!r.ok) return;
      const fx = (await r.json()) as FxResp;
      const now = Date.now();
      for (const [kind, v] of [['MEP', fx.mep], ['CCL', fx.ccl]] as const) {
        if (!v) continue;
        this.emit({
          type: 'fx',
          rate: { kind, buy: v.compra, sell: v.venta, changePct: v.prev ? (v.venta / v.prev - 1) * 100 : 0, updatedAt: v.updatedAt ? Date.parse(v.updatedAt) || now : now },
        });
      }
      if (fx.riesgoPais) this.emit({ type: 'country-risk', value: { value: fx.riesgoPais.valor, change: 0, updatedAt: now } });

      if (fx.ccl) {
        const changed = !this.ccl || this.ccl.v !== fx.ccl.venta;
        this.ccl = { v: fx.ccl.venta, prev: fx.ccl.prev };
        new Set([...this.usSnap.keys()]).forEach((s) => this.snapshotCedears(s));
        if (changed) this.usPx.forEach((_, s) => this.recalcCedears(s, now));
      }
    } catch {
      /* se reintenta en el próximo ciclo */
    }
  }

  // ───────────── CEDEARs calculados ─────────────
  private cedearsOf(s: string) {
    return CEDEARS.filter((c) => c.underlyingId === `US:${s}`);
  }

  /** Foto inicial del CEDEAR: necesita la foto de la acción y el CCL (actual y del día anterior). */
  private snapshotCedears(s: string) {
    const q = this.usSnap.get(s);
    if (!q || !this.ccl) return;
    const ccl = this.ccl.v;
    const cclPrev = this.ccl.prev ?? ccl;
    for (const c of this.cedearsOf(s)) {
      if (this.snapshotted.has(c.id)) continue;
      const k = c.ratio.shares / c.ratio.cedears;
      const price = (this.usPx.get(s) ?? q.c) * ccl * k;
      const quote: Partial<Quote> = {
        price,
        prevClose: q.pc * cclPrev * k,
        open: (q.o || q.pc) * cclPrev * k,
        high: Math.max((q.h || q.c) * ccl * k, price),
        low: Math.min((q.l || q.c) * ccl * k, price),
        volume: NaN,
        bid: undefined,
        ask: undefined,
        lastTickAt: Date.now(),
      };
      this.snapshotted.add(c.id);
      this.emit({ type: 'snapshot', assetId: c.id, quote });
    }
  }

  private recalcCedears(s: string, t: number) {
    const px = this.usPx.get(s);
    if (px == null || !this.ccl) return;
    for (const c of this.cedearsOf(s)) {
      if (!this.snapshotted.has(c.id)) continue;
      const price = px * this.ccl.v * (c.ratio.shares / c.ratio.cedears);
      this.emit({ type: 'tick', tick: { assetId: c.id, price, size: 0, timestamp: t, source: 'ws' } });
    }
  }
}
