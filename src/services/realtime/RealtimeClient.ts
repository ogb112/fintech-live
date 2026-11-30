import type { AssetId, RealtimeEvent } from '@/types/market';

/**
 * Contrato común para cualquier transporte de tiempo real (WebSocket, SSE, polling o simulador).
 * La UI y el store nunca conocen el proveedor concreto: solo consumen RealtimeEvent.
 */
export interface RealtimeClient {
  connect(): void;
  disconnect(): void;
  subscribe(ids: AssetId[]): void;
  unsubscribe(ids: AssetId[]): void;
  onEvent(listener: (e: RealtimeEvent) => void): () => void;
}

/** Utilidad base con manejo de listeners. */
export abstract class BaseRealtimeClient implements RealtimeClient {
  private listeners = new Set<(e: RealtimeEvent) => void>();

  abstract connect(): void;
  abstract disconnect(): void;
  abstract subscribe(ids: AssetId[]): void;
  abstract unsubscribe(ids: AssetId[]): void;

  onEvent(listener: (e: RealtimeEvent) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  protected emit(e: RealtimeEvent) {
    this.listeners.forEach((l) => l(e));
  }
}
