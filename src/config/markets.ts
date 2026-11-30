import type { Exchange } from '@/types/market';

/**
 * Horarios en minutos desde medianoche, en la zona horaria del exchange.
 * ⚠️ Verificar contra el calendario oficial de BYMA / NYSE y mantener actualizado
 *    (BYMA ha cambiado su horario de negociación varias veces).
 */
export interface SessionWindow {
  start: number;
  end: number;
}

export interface ExchangeHours {
  timeZone: string;
  preMarket?: SessionWindow;
  regular: SessionWindow;
  afterHours?: SessionWindow;
  /** Feriados "YYYY-MM-DD" — idealmente se descargan del backend. */
  holidays: string[];
  labels: { pre: string; open: string; after: string; closed: string };
}

const h = (hh: number, mm = 0) => hh * 60 + mm;

const US: ExchangeHours = {
  timeZone: 'America/New_York',
  preMarket: { start: h(4), end: h(9, 30) },
  regular: { start: h(9, 30), end: h(16) },
  afterHours: { start: h(16), end: h(20) },
  holidays: [],
  labels: {
    pre: 'Pre-Market',
    open: 'Mercado Abierto (En Vivo)',
    after: 'After-Hours',
    closed: 'Mercado Cerrado',
  },
};

const BYMA: ExchangeHours = {
  timeZone: 'America/Argentina/Buenos_Aires',
  preMarket: { start: h(10, 30), end: h(11) }, // pre-apertura
  regular: { start: h(11), end: h(17) },
  holidays: [],
  labels: {
    pre: 'Pre-Apertura',
    open: 'Mercado Abierto (En Vivo)',
    after: 'After-Hours',
    closed: 'Mercado Cerrado',
  },
};

export const MARKET_HOURS: Record<Exchange, ExchangeHours> = {
  NYSE: US,
  NASDAQ: US,
  BYMA,
};

/** Configuración del motor de tiempo real. */
export const REALTIME = {
  MOCK_TICK_INTERVAL_MS: 1500,
  /** Los ticks se agrupan y se aplican al store en lotes (evita re-renders por cada mensaje). */
  FLUSH_INTERVAL_MS: 100,
  MAX_INTRADAY_POINTS: 600,
  RECONNECT_BASE_MS: 1000,
  RECONNECT_MAX_MS: 30000,
};
