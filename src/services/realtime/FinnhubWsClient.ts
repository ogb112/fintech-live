import { REALTIME } from '@/config/markets';
import type { AssetId } from '@/types/market';
import { BaseRealtimeClient } from './RealtimeClient';

/**
 * Adaptador de ejemplo para un proveedor real (Finnhub trades por WebSocket).
 *
 * ⚠️ En producción NO conectes el celular directo al proveedor con tu API key:
 *    usá un relay propio (backend) que agregue los feeds de EE. UU. + BYMA + dólares,
 *    proteja las credenciales y respete las licencias de redistribución de datos.
 *    El relay puede exponer exactamente el mismo protocolo que este cliente.
 */
type FinnhubMsg = { type: 'trade'; data: { s: string; p: number; t: number; v: number }[] } | { type: 'ping' };

export class FinnhubWsClient extends BaseRealtimeClient {
  private ws: WebSocket | null = null;
  private subs = new Set<AssetId>();
  private attempts = 0;
  private manualClose = false;

  constructor(private url: string) {
    super();
  }

  private toSymbol = (id: AssetId) => (id.startsWith('US:') ? id.slice(3) : null);

  connect() {
    this.manualClose = false;
    this.emit({ type: 'status', status: this.attempts ? 'reconnecting' : 'connecting' });
    const ws = new WebSocket(this.url);
    this.ws = ws;

    ws.onopen = () => {
      this.attempts = 0;
      this.emit({ type: 'status', status: 'open' });
      this.send('subscribe', [...this.subs]); // re-suscribir tras reconexión
    };

    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data)) as FinnhubMsg;
      if (msg.type !== 'trade') return;
      for (const t of msg.data) {
        this.emit({
          type: 'tick',
          tick: { assetId: `US:${t.s}`, price: t.p, size: t.v, timestamp: t.t, source: 'ws' },
        });
      }
    };

    ws.onclose = () => {
      if (this.manualClose) return this.emit({ type: 'status', status: 'closed' });
      // Backoff exponencial con jitter.
      const delay = Math.min(REALTIME.RECONNECT_MAX_MS, REALTIME.RECONNECT_BASE_MS * 2 ** this.attempts++) * (0.5 + Math.random());
      this.emit({ type: 'status', status: 'reconnecting' });
      setTimeout(() => this.connect(), delay);
    };
  }

  disconnect() {
    this.manualClose = true;
    this.ws?.close();
    this.ws = null;
  }

  subscribe(ids: AssetId[]) {
    ids.forEach((id) => this.subs.add(id));
    this.send('subscribe', ids);
  }

  unsubscribe(ids: AssetId[]) {
    ids.forEach((id) => this.subs.delete(id));
    this.send('unsubscribe', ids);
  }

  private send(type: 'subscribe' | 'unsubscribe', ids: AssetId[]) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    ids
      .map(this.toSymbol)
      .filter((s): s is string => !!s)
      .forEach((symbol) => this.ws!.send(JSON.stringify({ type, symbol })));
  }
}
