import { create } from 'zustand';
import { REALTIME } from '@/config/markets';
import { INITIAL_CCL, INITIAL_COUNTRY_RISK, INITIAL_MEP, INITIAL_QUOTES } from '@/mocks/assets';
import { seedIntraday } from '@/services/market/historyService';
import type { AssetId, ChartPoint, ConnectionStatus, CountryRisk, FxKind, FxRate, PriceTick, Quote } from '@/types/market';

/**
 * Store de tiempo real.
 * - Normalizado por AssetId → cada componente se suscribe solo a su activo con un selector,
 *   así un tick de GGAL no re-renderiza la pantalla de AAPL.
 * - applyTicks recibe LOTES (el RealtimeManager agrupa cada 100 ms).
 */
interface MarketState {
  quotes: Record<AssetId, Quote>;
  intraday: Record<AssetId, ChartPoint[]>;
  lastSeq: Record<AssetId, number>;
  /** Activos cuya cotización real ya llegó (snapshot de la fuente). */
  real: Record<AssetId, true>;
  /** true cuando el feed de BYMA (IOL) está respondiendo: manda sobre simulados y calculados. */
  arLive: boolean;
  /** Activos de BYMA cuya cotización ya vino de IOL. */
  iol: Record<AssetId, true>;
  markIol: (id: AssetId) => void;
  setArLive: (v: boolean) => void;
  /** Sube cada vez que se agregan activos al universo (para re-renderizar listas y búsqueda). */
  universeVersion: number;
  /**
   * Aplica en UNA sola actualización todo lo que llega de IOL (miles de activos):
   * seeds = primera cotización real · patches = puntas/volumen/máx/mín · ticks = cambios de precio.
   */
  applyIolBatch: (b: { seeds: Record<AssetId, Partial<Quote>>; patches: Record<AssetId, Partial<Quote>>; ticks: PriceTick[]; newAssets: boolean }) => void;
  /** Actualiza campos de la cotización (puntas, volumen, máx/mín) sin tocar el intradiario. */
  patchQuote: (id: AssetId, q: Partial<Quote>) => void;
  fx: Partial<Record<FxKind, FxRate>>;
  countryRisk: CountryRisk;
  connection: ConnectionStatus;

  applyTicks: (ticks: PriceTick[]) => void;
  /** Reemplaza la cotización de ejemplo por una real y reinicia el intradiario desde este momento. */
  seedQuote: (id: AssetId, q: Partial<Quote>) => void;
  setFx: (rate: FxRate) => void;
  setCountryRisk: (v: CountryRisk) => void;
  setConnection: (s: ConnectionStatus) => void;
}

const initialIntraday = Object.fromEntries(
  Object.entries(INITIAL_QUOTES).map(([id, q]) => [id, seedIntraday(q.prevClose, q.price)]),
);

const EMPTY_QUOTE: Quote = { price: 0, prevClose: 0, open: 0, high: 0, low: 0, change: 0, changePct: 0, volume: NaN, lastTickAt: 0 };

export const useMarketStore = create<MarketState>((set) => ({
  quotes: INITIAL_QUOTES,
  intraday: initialIntraday,
  lastSeq: {},
  real: {},
  arLive: false,
  universeVersion: 0,
  applyIolBatch: ({ seeds, patches, ticks, newAssets }) =>
    set((s) => {
      const quotes = { ...s.quotes };
      const intraday = { ...s.intraday };
      const iol = { ...s.iol };
      const real = { ...s.real };
      const now = Date.now();
      const withChange = (q: Quote): Quote => {
        q.change = q.price - q.prevClose;
        q.changePct = q.prevClose ? (q.change / q.prevClose) * 100 : 0;
        return q;
      };
      for (const id in seeds) {
        const q = withChange({ ...(quotes[id] ?? EMPTY_QUOTE), ...seeds[id] } as Quote);
        quotes[id] = q;
        const t = q.lastTickAt || now;
        intraday[id] = [
          { timestamp: t - 1000, value: q.price },
          { timestamp: t, value: q.price },
        ];
        iol[id] = true;
        real[id] = true;
      }
      for (const id in patches) {
        if (quotes[id]) quotes[id] = withChange({ ...quotes[id], ...patches[id] });
      }
      for (const t of ticks) {
        const prev = quotes[t.assetId];
        if (!prev) continue;
        quotes[t.assetId] = withChange({ ...prev, price: t.price, high: Math.max(prev.high, t.price), low: Math.min(prev.low, t.price), lastTickAt: t.timestamp });
        const series = [...(intraday[t.assetId] ?? []), { timestamp: t.timestamp, value: t.price }];
        intraday[t.assetId] = series.length > REALTIME.MAX_INTRADAY_POINTS ? series.slice(-REALTIME.MAX_INTRADAY_POINTS) : series;
      }
      return { quotes, intraday, iol, real, ...(newAssets && { universeVersion: s.universeVersion + 1 }) };
    }),
  iol: {},
  markIol: (id) => set((s) => ({ iol: { ...s.iol, [id]: true } })),
  setArLive: (arLive) => set({ arLive }),
  patchQuote: (id, partial) =>
    set((s) => {
      const prev = s.quotes[id];
      if (!prev) return s;
      const q: Quote = { ...prev, ...partial };
      q.change = q.price - q.prevClose;
      q.changePct = q.prevClose ? (q.change / q.prevClose) * 100 : 0;
      return { quotes: { ...s.quotes, [id]: q } };
    }),
  fx: { CCL: INITIAL_CCL, MEP: INITIAL_MEP },
  countryRisk: INITIAL_COUNTRY_RISK,
  connection: 'connecting',

  applyTicks: (ticks) =>
    set((state) => {
      const quotes = { ...state.quotes };
      const intraday = { ...state.intraday };
      const lastSeq = { ...state.lastSeq };

      for (const t of ticks) {
        // Descarta ticks viejos o duplicados (llegan desordenados por la latencia).
        if (t.seq != null && t.seq <= (lastSeq[t.assetId] ?? -1)) continue;
        if (t.seq != null) lastSeq[t.assetId] = t.seq;

        const prev = quotes[t.assetId];
        if (!prev) continue;
        quotes[t.assetId] = {
          ...prev,
          price: t.price,
          change: t.price - prev.prevClose,
          changePct: ((t.price - prev.prevClose) / prev.prevClose) * 100,
          high: Math.max(prev.high, t.price),
          low: Math.min(prev.low, t.price),
          volume: prev.volume + t.size,
          bid: t.bid ?? prev.bid,
          ask: t.ask ?? prev.ask,
          bidSize: t.bidSize ?? prev.bidSize,
          askSize: t.askSize ?? prev.askSize,
          lastTickAt: t.timestamp,
        };

        const series = intraday[t.assetId] ?? [];
        const next = [...series, { timestamp: t.timestamp, value: t.price }];
        intraday[t.assetId] = next.length > REALTIME.MAX_INTRADAY_POINTS ? next.slice(-REALTIME.MAX_INTRADAY_POINTS) : next;
      }
      return { quotes, intraday, lastSeq };
    }),

  seedQuote: (id, partial) =>
    set((s) => {
      const prev = s.quotes[id];
      if (!prev) return s;
      const q: Quote = { ...prev, ...partial };
      q.change = q.price - q.prevClose;
      q.changePct = q.prevClose ? (q.change / q.prevClose) * 100 : 0;
      const t = q.lastTickAt || Date.now();
      return {
        quotes: { ...s.quotes, [id]: q },
        // Sin historial intradiario gratuito: la línea 1D arranca en este momento y crece con cada tick real.
        intraday: { ...s.intraday, [id]: [{ timestamp: t - 1000, value: q.price }, { timestamp: t, value: q.price }] },
        lastSeq: { ...s.lastSeq, [id]: -1 },
        real: { ...s.real, [id]: true },
      };
    }),

  setFx: (rate) => set((s) => ({ fx: { ...s.fx, [rate.kind]: rate } })),
  setCountryRisk: (countryRisk) => set({ countryRisk }),
  setConnection: (connection) => set({ connection }),
}));
