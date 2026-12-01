import { AppState, type AppStateStatus } from 'react-native';
import { REALTIME } from '@/config/markets';
import { ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import { useNewsStore } from '@/store/useNewsStore';
import type { AssetId, PriceTick, RealtimeEvent } from '@/types/market';
import { DATA_MODE } from '@/config/dataMode';
import { FinnhubWsClient } from './FinnhubWsClient';
import { startUniverseFeed } from './UniverseFeed';
import { LiveRealtimeClient } from './LiveRealtimeClient';
import { MockRealtimeClient } from './MockRealtimeClient';
import type { RealtimeClient } from './RealtimeClient';

/**
 * Orquestador único de tiempo real:
 *  - Elige el transporte (mock / WebSocket real) por variable de entorno.
 *  - Suscripciones con conteo de referencias: si Watchlist y Detalle miran AAPL, se suscribe una sola vez.
 *  - Batching: acumula ticks y los aplica al store cada FLUSH_INTERVAL_MS.
 *  - Pausa la conexión cuando la app va a background (batería + datos móviles).
 */
/** Activos que cotizan en BYMA (acciones locales y CEDEARs). */
const isByma = (id: AssetId) => ASSET_BY_ID[id]?.exchange === 'BYMA';

class RealtimeManager {
  private client: RealtimeClient;
  private refCount = new Map<AssetId, number>();
  private buffer: PriceTick[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private started = false;

  constructor() {
    const wsUrl = process.env.EXPO_PUBLIC_REALTIME_WS_URL;
    this.client =
      DATA_MODE === 'live'
        ? new LiveRealtimeClient()
        : DATA_MODE === 'ws' && wsUrl
          ? new FinnhubWsClient(wsUrl)
          : new MockRealtimeClient();
    this.client.onEvent(this.handle);
  }

  start() {
    if (this.started) return;
    this.started = true;
    startUniverseFeed();
    this.client.connect();
    this.flushTimer = setInterval(this.flush, REALTIME.FLUSH_INTERVAL_MS);
    AppState.addEventListener('change', this.onAppState);
  }

  /** Devuelve la función para desuscribirse (ideal para useEffect). */
  subscribe(ids: AssetId[]) {
    const expanded = this.expand(ids);
    const fresh = expanded.filter((id) => {
      const n = (this.refCount.get(id) ?? 0) + 1;
      this.refCount.set(id, n);
      return n === 1;
    });
    if (fresh.length) this.client.subscribe(fresh);

    return () => {
      const gone = expanded.filter((id) => {
        const n = (this.refCount.get(id) ?? 1) - 1;
        if (n <= 0) this.refCount.delete(id);
        else this.refCount.set(id, n);
        return n <= 0;
      });
      if (gone.length) this.client.unsubscribe(gone);
    };
  }

  /** Un CEDEAR necesita también el precio de su subyacente en EE. UU. */
  private expand(ids: AssetId[]) {
    const set = new Set(ids);
    ids.forEach((id) => {
      const m = ASSET_BY_ID[id];
      if (m?.type === 'CEDEAR') set.add(m.underlyingId);
    });
    return [...set];
  }

  private handle = (e: RealtimeEvent) => {
    const s = useMarketStore.getState();
    switch (e.type) {
      case 'tick':
        if (s.arLive && isByma(e.tick.assetId)) break; // el feed de IOL manda en BYMA
        if (e.tick.source === 'mock' && s.iol[e.tick.assetId]) break; // nunca pisar un precio real con uno simulado
        this.buffer.push(e.tick);
        break;
      case 'fx':
        s.setFx(e.rate);
        break;
      case 'country-risk':
        s.setCountryRisk(e.value);
        break;
      case 'status':
        s.setConnection(e.status);
        break;
      case 'news':
        if (useNewsStore.getState().source === 'mock') useNewsStore.getState().upsert([e.item]);
        break;
      case 'snapshot':
        if (s.arLive && isByma(e.assetId)) break;
        this.flush(); // aplica ticks pendientes antes de reemplazar la cotización
        s.seedQuote(e.assetId, e.quote);
        break;
    }
  };

  private flush = () => {
    if (!this.buffer.length) return;
    const batch = this.buffer;
    this.buffer = [];
    useMarketStore.getState().applyTicks(batch);
  };

  private onAppState = (state: AppStateStatus) => {
    if (state === 'active') {
      this.client.connect();
      this.client.subscribe([...this.refCount.keys()]);
    } else if (state === 'background') {
      this.client.disconnect();
    }
  };
}

export const realtime = new RealtimeManager();
