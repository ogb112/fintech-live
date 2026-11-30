import { create } from 'zustand';
import type { NewsItem } from '@/types/market';

type QuickTakeState = { status: 'loading' | 'done' | 'error'; text?: string };
export type NewsFeedSource = 'loading' | 'live' | 'mock';

interface NewsState {
  items: NewsItem[]; // siempre de más nueva a más vieja
  source: NewsFeedSource; // 'live' = Ámbito/Infobae/Finnhub · 'mock' = ejemplos (si el feed no responde)
  globalAvailable: boolean; // Wall Street necesita la clave de Finnhub
  updatedAt: number | null;
  quickTakes: Record<string, QuickTakeState>;
  upsert: (items: NewsItem[]) => void;
  setFeedMeta: (m: Partial<Pick<NewsState, 'source' | 'globalAvailable' | 'updatedAt'>>) => void;
  setQuickTake: (id: string, s: QuickTakeState) => void;
}

const MAX_ITEMS = 200;

export const useNewsStore = create<NewsState>((set) => ({
  items: [],
  source: 'loading',
  globalAvailable: false,
  updatedAt: null,
  quickTakes: {},
  upsert: (incoming) =>
    set((s) => {
      const byId = new Map(s.items.map((n) => [n.id, n]));
      incoming.forEach((n) => byId.set(n.id, { ...byId.get(n.id), ...n })); // dedupe por id
      return { items: [...byId.values()].sort((a, b) => b.publishedAt - a.publishedAt).slice(0, MAX_ITEMS) };
    }),
  setFeedMeta: (m) => set(m),
  setQuickTake: (id, q) => set((s) => ({ quickTakes: { ...s.quickTakes, [id]: q } })),
}));
