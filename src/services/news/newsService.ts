import { API_BASE } from '@/config/dataMode';
import { ASSET_BY_ID } from '@/mocks/assets';
import { INITIAL_NEWS } from '@/mocks/news';
import { useMarketStore } from '@/store/useMarketStore';
import { useNewsStore } from '@/store/useNewsStore';
import type { NewsItem } from '@/types/market';
import { formatPct } from '@/utils/format';

/**
 * Noticias reales vía /api/news (Ámbito + Infobae para Argentina, Finnhub para Wall Street).
 * Se consultan cada 60 s; el CDN de Vercel comparte la misma respuesta entre visitantes.
 * Si el feed no responde, se muestran las noticias de ejemplo y la app lo indica.
 */
const POLL_MS = 60_000;
let timer: ReturnType<typeof setInterval> | null = null;

type FeedResp = { AR: NewsItem[]; GLOBAL: NewsItem[]; updatedAt: number; globalAvailable: boolean };

export async function refreshNews(): Promise<void> {
  const store = useNewsStore.getState();
  try {
    const res = await fetch(`${API_BASE}/api/news`);
    if (!res.ok) throw new Error(`News HTTP ${res.status}`);
    const data = (await res.json()) as FeedResp;
    const items = [...(data.AR ?? []), ...(data.GLOBAL ?? [])];
    if (!items.length) throw new Error('feed vacío');
    if (store.source !== 'live') useNewsStore.setState({ items: [] }); // descarta ejemplos
    useNewsStore.getState().upsert(items);
    store.setFeedMeta({ source: 'live', globalAvailable: !!data.globalAvailable, updatedAt: data.updatedAt ?? Date.now() });
  } catch {
    if (useNewsStore.getState().source !== 'live') {
      store.upsert(INITIAL_NEWS);
      store.setFeedMeta({ source: 'mock' });
    }
  }
}

/** Llamar una vez al iniciar la app. */
export function startNewsFeed() {
  if (timer) return;
  refreshNews();
  timer = setInterval(refreshNews, POLL_MS);
}

/**
 * "Resumen rápido": extracto de la propia fuente + cómo se mueven hoy los activos mencionados.
 * No usa IA ni inventa texto: lo que se muestra es de la nota original y de los precios de la app.
 */
export function loadQuickTake(item: NewsItem): void {
  const { setQuickTake } = useNewsStore.getState();
  const quotes = useMarketStore.getState().quotes;
  const moves = item.tickers
    .filter((id) => quotes[id])
    .slice(0, 3)
    .map((id) => `${ASSET_BY_ID[id]?.ticker}${id.startsWith('CEDEAR:') ? ' (CEDEAR)' : ''} ${formatPct(quotes[id].changePct)}`)
    .join(' · ');
  const base = item.summary || item.quickTake || '';
  const text = [base, moves ? `Hoy: ${moves}.` : ''].filter(Boolean).join('\n');
  setQuickTake(item.id, text ? { status: 'done', text } : { status: 'error' });
}
