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
  fx: Partial<Record<FxKind, FxRate>>;
  countryRisk: CountryRisk;
  connection: ConnectionStatus;

  applyTicks: (ticks: PriceTick[]) => void;
  setFx: (rate: FxRate) => void;
  setCountryRisk: (v: CountryRisk) => void;
  setConnection: (s: ConnectionStatus) => void;
}

const initialIntraday = Object.fromEntries(
  Object.entries(INITIAL_QUOTES).map(([id, q]) => [id, seedIntraday(q.prevClose, q.price)]),
);

export const useMarketStore = create<MarketState>((set) => ({
  quotes: INITIAL_QUOTES,
  intraday: initialIntraday,
  lastSeq: {},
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

  setFx: (rate) => set((s) => ({ fx: { ...s.fx, [rate.kind]: rate } })),
  setCountryRisk: (countryRisk) => set({ countryRisk }),
  setConnection: (connection) => set({ connection }),
}));
