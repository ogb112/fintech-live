/**
 * Modelo de dominio de la app.
 * Convención de IDs: "US:AAPL" (acción EE. UU.), "BA:GGAL" (acción BYMA), "CEDEAR:AAPL" (CEDEAR en BYMA).
 * Así evitamos colisiones: el CEDEAR de Apple y la acción de Apple comparten ticker pero no ID.
 */

// ───────────────────────── Primitivos ─────────────────────────
export type AssetId = string;
export type Exchange = 'NYSE' | 'NASDAQ' | 'BYMA';
export type Currency = 'USD' | 'ARS';
export type AssetType = 'US_STOCK' | 'AR_STOCK' | 'CEDEAR';
export type Sentiment = 'ALCISTA' | 'NEUTRAL' | 'BAJISTA';
export type Timeframe = '1D' | '1S' | '1M' | '6M' | '1A' | '5A';
export type ChartType = 'line' | 'candle';

export type MarketSession = 'PRE_MARKET' | 'OPEN' | 'AFTER_HOURS' | 'CLOSED';
export interface MarketStatus {
  exchange: Exchange;
  session: MarketSession;
  /** "Mercado Abierto (En Vivo)", "Pre-Market", "After-Hours", "Mercado Cerrado" */
  label: string;
  isLive: boolean;
}

// ───────────────────────── Cotización ─────────────────────────
export interface Quote {
  price: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  change: number; // nominal vs. cierre anterior
  changePct: number; // %
  volume: number; // acumulado del día (nominales)
  bid?: number;
  ask?: number;
  bidSize?: number;
  askSize?: number;
  lastTickAt: number; // epoch ms del último tick recibido
}

// ───────────────────────── Activos ─────────────────────────
interface AssetMetaBase {
  id: AssetId;
  ticker: string;
  name: string;
  logoUrl?: string;
  exchange: Exchange;
  currency: Currency;
  sector?: string;
  peRatio?: number | null;
  dividendYield?: number | null; // %
}

/** Acción de EE. UU. (NYSE / NASDAQ), cotiza en USD. */
export interface USStockMeta extends AssetMetaBase {
  type: 'US_STOCK';
  exchange: 'NYSE' | 'NASDAQ';
  currency: 'USD';
}

/** Acción argentina en BYMA, cotiza en ARS. */
export interface ARStockMeta extends AssetMetaBase {
  type: 'AR_STOCK';
  exchange: 'BYMA';
  currency: 'ARS';
  panel: 'LIDER' | 'GENERAL';
}

/**
 * Ratio de conversión "20:1" → 20 CEDEARs equivalen a 1 acción subyacente.
 * { cedears: 20, shares: 1 }
 */
export interface CedearRatio {
  cedears: number;
  shares: number;
}

export interface CedearMeta extends AssetMetaBase {
  type: 'CEDEAR';
  exchange: 'BYMA';
  currency: 'ARS';
  underlyingId: AssetId; // ej. "US:AAPL"
  /** Ratio de conversión verificado. Puede faltar en CEDEARs agregados dinámicamente (IOL no lo informa). */
  ratio?: CedearRatio;
}

export type AssetMeta = USStockMeta | ARStockMeta | CedearMeta;

/** Valores del CEDEAR que se recalculan en vivo con cada tick del subyacente o del CCL. */
export interface CedearDerived {
  referenceCCL: number; // CCL de mercado (feed de dólares)
  impliedCCL: number; // CCL que surge del propio CEDEAR = precioARS × ratio / precioUSD
  premiumPct: number; // prima (+) o descuento (−) del CEDEAR vs. CCL de mercado, %
  priceUSD: number; // precio del CEDEAR expresado en USD (precioARS / CCL ref.)
  theoreticalPriceARS: number; // precioUSD subyacente × CCL ref. / ratio
  underlyingPriceUSD: number;
  underlyingChangePct: number;
  cclChangePct: number;
  /** Variación esperada por el movimiento conjunto: (1+Δacción)(1+ΔCCL) − 1, en % */
  explainedChangePct: number;
}

export type USStock = USStockMeta & { quote: Quote };
export type ARStock = ARStockMeta & { quote: Quote };
export type Cedear = CedearMeta & {
  quote: Quote;
  underlyingQuote?: Quote;
  derived?: CedearDerived;
};
export type Asset = USStock | ARStock | Cedear;

// ───────────────────────── Tiempo real ─────────────────────────
export interface PriceTick {
  assetId: AssetId;
  price: number;
  size: number; // nominales operados en este tick
  timestamp: number; // epoch ms (hora del exchange, no del dispositivo)
  bid?: number;
  ask?: number;
  bidSize?: number;
  askSize?: number;
  seq?: number; // para descartar ticks fuera de orden
  source: 'ws' | 'sse' | 'poll' | 'mock';
}

export type FxKind = 'MEP' | 'CCL' | 'OFICIAL';
export interface FxRate {
  kind: FxKind;
  buy: number;
  sell: number;
  changePct: number;
  updatedAt: number;
}

export interface CountryRisk {
  value: number; // puntos básicos
  change: number;
  updatedAt: number;
}

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export type RealtimeEvent =
  | { type: 'tick'; tick: PriceTick }
  | { type: 'fx'; rate: FxRate }
  | { type: 'country-risk'; value: CountryRisk }
  | { type: 'status'; status: ConnectionStatus }
  | { type: 'news'; item: NewsItem }
  /** Cotización completa (apertura, máx., mín., cierre anterior) al conectar: reemplaza los datos de ejemplo. */
  | { type: 'snapshot'; assetId: AssetId; quote: Partial<Quote> };

// ───────────────────────── Gráficos ─────────────────────────
export interface ChartPoint {
  timestamp: number;
  value: number;
}
export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

// ───────────────────────── Noticias ─────────────────────────
export type NewsRegion = 'AR' | 'GLOBAL';
export interface NewsItem {
  id: string;
  headline: string;
  source: { name: string; url?: string };
  url: string;
  publishedAt: number; // epoch ms → "NUEVO" si < 15 min (ver utils/news.ts)
  region: NewsRegion;
  tickers: AssetId[]; // tocables → navegan al detalle
  quickTake?: string; // "Resumen rápido" de 2 líneas
  summary?: string; // extracto corto de la fuente (noticias reales)
  lang?: 'es' | 'en';
  sentiment?: Sentiment;
  isBreaking?: boolean;
}

// ───────────────────────── IA ─────────────────────────
export interface AssetInsight {
  assetId: AssetId;
  generatedAt: number;
  dataAsOf: number; // hora de los datos usados para generar
  whyMoving: string; // 1. Por qué sube o baja hoy
  context: string; // 2. Contexto fundamental y cambiario
  sentiment: { label: Sentiment; rationale: string }; // 3. Sentimiento
  sources: { id: string; title: string; url?: string }[];
  disclaimer: string;
}
