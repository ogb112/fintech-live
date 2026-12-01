/**
 * Datos de ejemplo (NO son cotizaciones reales). Sirven para el simulador y el desarrollo offline.
 * Ratios de CEDEAR verificados (nov. 2026): AAPL 20, MSFT 30, NVDA 24, MELI 120, KO 5, SPY 60. BYMA los cambia ante splits: revisar.
 */
import type { AssetMeta, CedearMeta, CountryRisk, FxRate, Quote, USStockMeta } from '@/types/market';

// ───────────── Acciones EE. UU. ─────────────
const US: (USStockMeta & { px: number; prev: number; vol: number })[] = [
  { id: 'US:AAPL', ticker: 'AAPL', name: 'Apple Inc.', type: 'US_STOCK', exchange: 'NASDAQ', currency: 'USD', sector: 'Tecnología', peRatio: 33.1, dividendYield: 0.44, px: 232.4, prev: 230.1, vol: 18_400_000 },
  { id: 'US:MSFT', ticker: 'MSFT', name: 'Microsoft Corp.', type: 'US_STOCK', exchange: 'NASDAQ', currency: 'USD', sector: 'Tecnología', peRatio: 35.2, dividendYield: 0.72, px: 418.9, prev: 421.3, vol: 9_800_000 },
  { id: 'US:NVDA', ticker: 'NVDA', name: 'NVIDIA Corp.', type: 'US_STOCK', exchange: 'NASDAQ', currency: 'USD', sector: 'Semiconductores', peRatio: 52.7, dividendYield: 0.03, px: 141.2, prev: 138.6, vol: 61_000_000 },
  { id: 'US:MELI', ticker: 'MELI', name: 'MercadoLibre Inc.', type: 'US_STOCK', exchange: 'NASDAQ', currency: 'USD', sector: 'Consumo / E-commerce', peRatio: 58.4, dividendYield: null, px: 2010, prev: 2032, vol: 210_000 },
  { id: 'US:KO', ticker: 'KO', name: 'The Coca-Cola Company', type: 'US_STOCK', exchange: 'NYSE', currency: 'USD', sector: 'Consumo masivo', peRatio: 24.8, dividendYield: 2.9, px: 69.8, prev: 69.5, vol: 7_100_000 },
  { id: 'US:SPY', ticker: 'SPY', name: 'SPDR S&P 500 ETF', type: 'US_STOCK', exchange: 'NYSE', currency: 'USD', sector: 'ETF', peRatio: null, dividendYield: 1.2, px: 598.3, prev: 594.9, vol: 44_000_000 },
];

// ───────────── CEDEARs (precio derivado del subyacente × CCL / ratio) ─────────────
const CEDEARS: (CedearMeta & { vol: number; prevPremium: number })[] = [
  { id: 'CEDEAR:AAPL', ticker: 'AAPL', name: 'Apple Inc.', type: 'CEDEAR', exchange: 'BYMA', currency: 'ARS', underlyingId: 'US:AAPL', ratio: { cedears: 20, shares: 1 }, sector: 'Tecnología', peRatio: 33.1, dividendYield: 0.44, vol: 412_000, prevPremium: 0.003 },
  { id: 'CEDEAR:MSFT', ticker: 'MSFT', name: 'Microsoft Corp.', type: 'CEDEAR', exchange: 'BYMA', currency: 'ARS', underlyingId: 'US:MSFT', ratio: { cedears: 30, shares: 1 }, sector: 'Tecnología', peRatio: 35.2, dividendYield: 0.72, vol: 98_000, prevPremium: 0.004 },
  { id: 'CEDEAR:NVDA', ticker: 'NVDA', name: 'NVIDIA Corp.', type: 'CEDEAR', exchange: 'BYMA', currency: 'ARS', underlyingId: 'US:NVDA', ratio: { cedears: 24, shares: 1 }, sector: 'Semiconductores', peRatio: 52.7, dividendYield: 0.03, vol: 1_250_000, prevPremium: 0.002 },
  { id: 'CEDEAR:MELI', ticker: 'MELI', name: 'MercadoLibre Inc.', type: 'CEDEAR', exchange: 'BYMA', currency: 'ARS', underlyingId: 'US:MELI', ratio: { cedears: 120, shares: 1 }, sector: 'Consumo / E-commerce', peRatio: 58.4, dividendYield: null, vol: 96_000, prevPremium: 0.005 },
  { id: 'CEDEAR:KO', ticker: 'KO', name: 'The Coca-Cola Company', type: 'CEDEAR', exchange: 'BYMA', currency: 'ARS', underlyingId: 'US:KO', ratio: { cedears: 5, shares: 1 }, sector: 'Consumo masivo', peRatio: 24.8, dividendYield: 2.9, vol: 150_000, prevPremium: 0.006 },
  { id: 'CEDEAR:SPY', ticker: 'SPY', name: 'SPDR S&P 500 ETF', type: 'CEDEAR', exchange: 'BYMA', currency: 'ARS', underlyingId: 'US:SPY', ratio: { cedears: 60, shares: 1 }, sector: 'ETF', peRatio: null, dividendYield: 1.2, vol: 330_000, prevPremium: 0.003 },
];

// ───────────── Acciones argentinas (BYMA) ─────────────
const AR: (AssetMeta & { type: 'AR_STOCK'; px: number; prev: number; vol: number })[] = [
  { id: 'BA:GGAL', ticker: 'GGAL', name: 'Grupo Financiero Galicia', type: 'AR_STOCK', exchange: 'BYMA', currency: 'ARS', panel: 'LIDER', sector: 'Bancos', peRatio: 7.9, dividendYield: 2.1, px: 6_810, prev: 6_720, vol: 2_350_000 },
  { id: 'BA:YPFD', ticker: 'YPFD', name: 'YPF S.A.', type: 'AR_STOCK', exchange: 'BYMA', currency: 'ARS', panel: 'LIDER', sector: 'Energía', peRatio: 9.6, dividendYield: null, px: 48_350, prev: 48_900, vol: 310_000 },
  { id: 'BA:PAMP', ticker: 'PAMP', name: 'Pampa Energía', type: 'AR_STOCK', exchange: 'BYMA', currency: 'ARS', panel: 'LIDER', sector: 'Energía', peRatio: 8.4, dividendYield: null, px: 4_120, prev: 4_085, vol: 1_420_000 },
  { id: 'BA:BMA', ticker: 'BMA', name: 'Banco Macro', type: 'AR_STOCK', exchange: 'BYMA', currency: 'ARS', panel: 'LIDER', sector: 'Bancos', peRatio: 6.8, dividendYield: 3.4, px: 12_480, prev: 12_610, vol: 540_000 },
  { id: 'BA:TXAR', ticker: 'TXAR', name: 'Ternium Argentina', type: 'AR_STOCK', exchange: 'BYMA', currency: 'ARS', panel: 'LIDER', sector: 'Materiales', peRatio: 11.2, dividendYield: 1.5, px: 905, prev: 912, vol: 3_900_000 },
];

/** Cierre anterior de los dólares: base para calcular su variación diaria. */
export const PREV_CLOSE_FX = { CCL: 1485 / 1.002, MEP: 1470 / 1.001 };
export const INITIAL_CCL: FxRate = { kind: 'CCL', buy: 1478, sell: 1485, changePct: 0.2, updatedAt: Date.now() };
export const INITIAL_MEP: FxRate = { kind: 'MEP', buy: 1462, sell: 1470, changePct: 0.1, updatedAt: Date.now() };
export const INITIAL_COUNTRY_RISK: CountryRisk = { value: 640, change: 0, updatedAt: Date.now() };

const strip = <T extends object>(o: T, keys: string[]) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) as AssetMeta;

export const ASSETS: AssetMeta[] = [
  ...CEDEARS.map((a) => strip(a, ['vol', 'prevPremium'])),
  ...US.map((a) => strip(a, ['px', 'prev', 'vol'])),
  ...AR.map((a) => strip(a, ['px', 'prev', 'vol'])),
];

export const ASSET_BY_ID: Record<string, AssetMeta> = Object.fromEntries(ASSETS.map((a) => [a.id, a]));

/** Acciones de EE. UU. que sigue Finnhub en tiempo real (el plan gratis admite hasta 50 símbolos). */
export const CORE_US_TICKERS = new Set(US.map((a) => a.ticker));

/**
 * Suma activos al universo (los que llegan de IOL). No reemplaza los existentes.
 * Devuelve cuántos se agregaron. Los componentes se enteran por store.universeVersion.
 */
export function registerAssets(metas: AssetMeta[]): number {
  let added = 0;
  for (const m of metas) {
    if (ASSET_BY_ID[m.id]) continue;
    ASSETS.push(m);
    ASSET_BY_ID[m.id] = m;
    added++;
  }
  return added;
}

const q = (prevClose: number, price: number, volume: number, spreadPct = 0): Quote => ({
  price,
  prevClose,
  open: prevClose,
  high: Math.max(prevClose, price),
  low: Math.min(prevClose, price),
  change: price - prevClose,
  changePct: ((price - prevClose) / prevClose) * 100,
  volume,
  ...(spreadPct > 0 && {
    bid: price * (1 - spreadPct / 200),
    ask: price * (1 + spreadPct / 200),
    bidSize: 300,
    askSize: 250,
  }),
  lastTickAt: Date.now(),
});

const r1 = (v: number) => Math.round(v * 10) / 10;
const ccl = INITIAL_CCL.sell;
const prevCcl = PREV_CLOSE_FX.CCL;

export const INITIAL_QUOTES: Record<string, Quote> = {
  ...Object.fromEntries(US.map((a) => [a.id, q(a.prev, a.px, a.vol)])),
  ...Object.fromEntries(AR.map((a) => [a.id, q(a.prev, a.px, a.vol, 0.3)])),
  ...Object.fromEntries(
    CEDEARS.map((c) => {
      const u = US.find((x) => x.id === c.underlyingId)!;
      const k = c.ratio!.shares / c.ratio!.cedears;
      const price = r1(u.px * ccl * k * 1.004);
      const prev = r1(u.prev * prevCcl * k * (1 + c.prevPremium));
      return [c.id, q(prev, price, c.vol, 0.35)];
    }),
  ),
};
