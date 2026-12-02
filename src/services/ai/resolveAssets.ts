import { ASSETS, ASSET_BY_ID } from '@/mocks/assets';
import type { AssetId, AssetMeta } from '@/types/market';

export type AskAsset = { ticker: string; name: string; type: AssetMeta['type']; us?: string };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Nombres populares → ticker (lo que la gente escribe de verdad). */
const ALIASES: Record<string, string> = {
  amazon: 'AMZN', apple: 'AAPL', google: 'GOOGL', alphabet: 'GOOGL', microsoft: 'MSFT', nvidia: 'NVDA', tesla: 'TSLA', meta: 'META', facebook: 'META',
  netflix: 'NFLX', 'mercado libre': 'MELI', mercadolibre: 'MELI', meli: 'MELI', coca: 'KO', 'coca-cola': 'KO', disney: 'DIS', intel: 'INTC', amd: 'AMD',
  galicia: 'GGAL', ypf: 'YPFD', pampa: 'PAMP', macro: 'BMA', 'banco macro': 'BMA', supervielle: 'SUPV', ternium: 'TXAR', aluar: 'ALUA', telecom: 'TECO2',
  transener: 'TRAN', 'loma negra': 'LOMA', edenor: 'EDN', 'central puerto': 'CEPU', 'transportadora de gas': 'TGSU2', tgs: 'TGSU2', bbva: 'BBAR', vista: 'VIST',
  globant: 'GLOB', despegar: 'DESP', walmart: 'WMT', 'mc donalds': 'MCD', mcdonalds: 'MCD', nike: 'NKE', paypal: 'PYPL', spotify: 'SPOT', uber: 'UBER',
  'berkshire': 'BRK.B', 'jp morgan': 'JPM', jpmorgan: 'JPM', visa: 'V', mastercard: 'MA', pfizer: 'PFE', exxon: 'XOM', chevron: 'CVX', boeing: 'BA', 'sp500': 'SPY', 's&p': 'SPY',
};
const STOP = new Set(['A', 'Y', 'O', 'E', 'EL', 'LA', 'DE', 'EN', 'HOY', 'QUE', 'POR', 'ES', 'UN', 'SE', 'LO', 'ME', 'MI', 'TE', 'SI', 'NO', 'YA', 'CCL', 'MEP', 'IA', 'USD', 'ARS', 'EEUU', 'CEDEAR', 'CEDEARS']);

/** Prioridad al elegir entre homónimos: acción local/EE. UU. antes que el CEDEAR. */
const rank = (a: AssetMeta) => (a.type === 'CEDEAR' ? 1 : 0);
function byTicker(t: string): AssetMeta | undefined {
  const all = ASSETS.filter((a) => a.ticker === t);
  return all.sort((x, y) => rank(x) - rank(y))[0];
}

/**
 * Detecta de qué activos habla la pregunta ("¿por qué cayó Amazon?" → AMZN).
 * 1) el activo de la pantalla donde se preguntó, 2) tickers en mayúsculas, 3) nombres populares.
 */
export function resolveAssets(question: string, contextId?: AssetId | null): AskAsset[] {
  const found: AssetMeta[] = [];
  const add = (a?: AssetMeta) => {
    if (a && !found.some((f) => f.ticker === a.ticker || (f.type === 'CEDEAR' && f.underlyingId === a.id) || (a.type === 'CEDEAR' && a.underlyingId === f.id))) found.push(a);
  };
  if (contextId) add(ASSET_BY_ID[contextId]);

  for (const tok of question.match(/\b[A-Z][A-Z0-9.]{1,5}\b/g) ?? []) if (!STOP.has(tok)) add(byTicker(tok));

  const q = ` ${norm(question).replace(/[^a-z0-9&\- ]/g, ' ')} `;
  for (const [name, t] of Object.entries(ALIASES).sort((a, b) => b[0].length - a[0].length)) {
    if (q.includes(` ${name} `)) add(byTicker(t));
  }
  // Último recurso: palabra del nombre de una empresa (≥ 5 letras) dentro de la pregunta.
  if (!found.length) {
    const words = q.split(' ').filter((w) => w.length >= 5);
    for (const a of ASSETS) {
      if (a.type === 'CEDEAR') continue;
      const first = norm(a.name).split(/[^a-z0-9]+/)[0];
      if (first && first.length >= 5 && words.includes(first)) {
        add(a);
        break;
      }
    }
  }
  return found.slice(0, 2).map((a) => ({
    ticker: a.ticker,
    name: a.name,
    type: a.type,
    us: a.type === 'CEDEAR' ? (a.underlyingId ?? '').split(':')[1] : undefined,
  }));
}
