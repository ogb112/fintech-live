import { ASSET_BY_ID } from '@/mocks/assets';
import { INITIAL_NEWS } from '@/mocks/news';
import { useMarketStore } from '@/store/useMarketStore';
import { useNewsStore } from '@/store/useNewsStore';
import type { NewsItem } from '@/types/market';
import { formatPct } from '@/utils/format';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** Pull-to-refresh / primera carga. Las noticias nuevas en vivo llegan por el stream (evento 'news'). */
export async function refreshNews(): Promise<void> {
  if (API_URL) {
    const res = await fetch(`${API_URL}/news?limit=50`);
    if (!res.ok) throw new Error(`News HTTP ${res.status}`);
    useNewsStore.getState().upsert((await res.json()) as NewsItem[]);
    return;
  }
  await new Promise((r) => setTimeout(r, 600));
  useNewsStore.getState().upsert(INITIAL_NEWS);
}

/**
 * "Resumen rápido": 2 líneas sobre cómo impacta al inversor.
 * Se pide bajo demanda (al tocar el botón) y se cachea: no tiene sentido pagar un LLM por cada noticia del feed.
 * Backend: GET /news/:id/quick-take → usa backend/prompts/news-quicktake.system.md
 */
export async function loadQuickTake(item: NewsItem): Promise<void> {
  const { quickTakes, setQuickTake } = useNewsStore.getState();
  if (item.quickTake) return setQuickTake(item.id, { status: 'done', text: item.quickTake });
  const current = quickTakes[item.id];
  if (current?.status === 'loading' || current?.status === 'done') return;

  setQuickTake(item.id, { status: 'loading' });
  try {
    let text: string;
    if (API_URL) {
      const res = await fetch(`${API_URL}/news/${encodeURIComponent(item.id)}/quick-take`);
      if (!res.ok) throw new Error();
      text = ((await res.json()) as { text: string }).text;
    } else {
      text = await mockQuickTake(item);
    }
    setQuickTake(item.id, { status: 'done', text });
  } catch {
    setQuickTake(item.id, { status: 'error' });
  }
}

async function mockQuickTake(item: NewsItem): Promise<string> {
  await new Promise((r) => setTimeout(r, 700));
  const quotes = useMarketStore.getState().quotes;
  const moves = item.tickers
    .slice(0, 2)
    .map((id) => (quotes[id] ? `${ASSET_BY_ID[id]?.ticker} ${formatPct(quotes[id].changePct)}` : null))
    .filter(Boolean)
    .join(', ');
  const hasCedear = item.tickers.some((id) => id.startsWith('CEDEAR:'));
  return `${moves ? `Los activos mencionados se mueven así hoy: ${moves}. ` : ''}${
    hasCedear ? 'Para tenedores de CEDEARs, el efecto combina el precio en EE. UU. y el CCL.' : 'El impacto directo es sobre las acciones mencionadas y su sector.'
  } (Resumen de ejemplo.)`;
}
