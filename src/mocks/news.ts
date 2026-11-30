/**
 * Noticias de EJEMPLO para desarrollo (titulares ficticios, fuente "Demo").
 * En producción llegan del backend, que agrega fuentes con licencia y etiqueta los tickers afectados.
 */
import type { NewsItem } from '@/types/market';

const min = 60_000;
const now = Date.now();

export const INITIAL_NEWS: NewsItem[] = [
  { id: 'n1', region: 'AR', headline: 'El dólar CCL opera con leve suba y la brecha con el oficial se mantiene estable', source: { name: 'Demo AR' }, url: 'https://example.com/n1', publishedAt: now - 4 * min, tickers: ['CEDEAR:AAPL', 'CEDEAR:SPY'], isBreaking: true },
  { id: 'n2', region: 'AR', headline: 'Bancos lideran las subas del panel líder en BYMA', source: { name: 'Demo AR' }, url: 'https://example.com/n2', publishedAt: now - 11 * min, tickers: ['BA:GGAL', 'BA:BMA'] },
  { id: 'n3', region: 'GLOBAL', headline: 'Wall Street abre mixto a la espera de datos de inflación en EE. UU.', source: { name: 'Demo Global' }, url: 'https://example.com/n3', publishedAt: now - 7 * min, tickers: ['US:SPY', 'CEDEAR:SPY'] },
  { id: 'n4', region: 'GLOBAL', headline: 'Las tecnológicas avanzan impulsadas por el sector de semiconductores', source: { name: 'Demo Global' }, url: 'https://example.com/n4', publishedAt: now - 26 * min, tickers: ['US:NVDA', 'CEDEAR:NVDA', 'US:MSFT'] },
  { id: 'n5', region: 'AR', headline: 'El riesgo país retrocede y los bonos en dólares suben en la rueda', source: { name: 'Demo AR' }, url: 'https://example.com/n5', publishedAt: now - 48 * min, tickers: ['BA:YPFD', 'BA:PAMP'] },
  { id: 'n6', region: 'GLOBAL', headline: 'Empresas de e-commerce de la región, atentas a los resultados trimestrales', source: { name: 'Demo Global' }, url: 'https://example.com/n6', publishedAt: now - 95 * min, tickers: ['US:MELI', 'CEDEAR:MELI'] },
  { id: 'n7', region: 'GLOBAL', headline: 'Rendimientos del Tesoro a 10 años, sin grandes cambios en la jornada', source: { name: 'Demo Global' }, url: 'https://example.com/n7', publishedAt: now - 140 * min, tickers: ['US:SPY'] },
  { id: 'n8', region: 'AR', headline: 'Energéticas con volumen alto tras anuncios del sector', source: { name: 'Demo AR' }, url: 'https://example.com/n8', publishedAt: now - 190 * min, tickers: ['BA:YPFD', 'BA:PAMP', 'BA:TXAR'] },
];

/** Titulares que el simulador "publica" cada tanto para probar el feed en vivo. */
export const LIVE_NEWS_POOL: Omit<NewsItem, 'id' | 'publishedAt' | 'url'>[] = [
  { region: 'AR', headline: 'Último momento: el MEP acelera la suba en el cierre de la rueda', source: { name: 'Demo AR' }, tickers: ['CEDEAR:AAPL', 'CEDEAR:KO'], isBreaking: true },
  { region: 'GLOBAL', headline: 'Último momento: el S&P 500 marca máximo intradiario', source: { name: 'Demo Global' }, tickers: ['US:SPY', 'CEDEAR:SPY'], isBreaking: true },
  { region: 'AR', headline: 'Galicia encabeza el volumen operado en acciones locales', source: { name: 'Demo AR' }, tickers: ['BA:GGAL'] },
  { region: 'GLOBAL', headline: 'Bebidas y consumo masivo, el sector más defensivo de la jornada', source: { name: 'Demo Global' }, tickers: ['US:KO', 'CEDEAR:KO'] },
  { region: 'GLOBAL', headline: 'Microsoft y Apple sostienen al Nasdaq en una rueda de baja actividad', source: { name: 'Demo Global' }, tickers: ['US:MSFT', 'US:AAPL'] },
];
