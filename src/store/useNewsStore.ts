import { create } from 'zustand';
import { INITIAL_NEWS } from '@/mocks/news';
import type { NewsItem } from '@/types/market';

type QuickTakeState = { status: 'loading' | 'done' | 'error'; text?: string };

interface NewsState {
  items: NewsItem[]; // siempre ordenadas de más nueva a más vieja
  quickTakes: Record<string, QuickTakeState>;
  upsert: (items: NewsItem[]) => void;
  setQuickTake: (id: string, s: QuickTakeState) => void;
}

const MAX_ITEMS = 200;

export const useNewsStore = create<NewsState>((set) => ({
  items: [...INITIAL_NEWS].sort((a, b) => b.publishedAt - a.publishedAt),
  quickTakes: {},
  upsert: (incoming) =>
    set((s) => {
      const byId = new Map(s.items.map((n) => [n.id, n]));
      incoming.forEach((n) => byId.set(n.id, { ...byId.get(n.id), ...n })); // dedupe por id (WS + refresh)
      return { items: [...byId.values()].sort((a, b) => b.publishedAt - a.publishedAt).slice(0, MAX_ITEMS) };
    }),
  setQuickTake: (id, q) => set((s) => ({ quickTakes: { ...s.quickTakes, [id]: q } })),
}));
