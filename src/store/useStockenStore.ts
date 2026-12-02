import { create } from 'zustand';
import { API_BASE } from '@/config/api';
import { resolveAssets, type AskAsset } from '@/services/ai/resolveAssets';
import type { AssetId } from '@/types/market';

export type Source = { n: number; title: string; source: string; url: string; at: number };
export type Msg =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; text: string; sources?: Source[]; warning?: string | null; error?: boolean; assets?: string[] };

interface State {
  messages: Msg[];
  pending: boolean;
  lastAssets: AskAsset[];
  ask: (question: string, contextId?: AssetId | null) => Promise<void>;
  clear: () => void;
}

const uid = () => Math.random().toString(36).slice(2);

export const useStockenStore = create<State>((set, get) => ({
  messages: [],
  pending: false,
  lastAssets: [],
  clear: () => set({ messages: [], lastAssets: [] }),
  ask: async (question, contextId) => {
    const q = question.trim();
    if (!q || get().pending) return;
    // Si no menciona ninguna acción, se asume que sigue hablando de la anterior ("¿y en el mes?").
    let assets = resolveAssets(q, contextId);
    if (!assets.length && get().messages.length) assets = get().lastAssets;
    const history = get()
      .messages.filter((m) => !(m.role === 'assistant' && m.error))
      .slice(-4)
      .map((m) => ({ role: m.role, text: m.text }));
    set((s) => ({ pending: true, lastAssets: assets, messages: [...s.messages, { id: uid(), role: 'user', text: q }] }));
    try {
      const r = await fetch(`${API_BASE}/api/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, assets, history }) });
      const j = await r.json();
      set((s) => ({
        messages: [
          ...s.messages,
          j.ok
            ? { id: uid(), role: 'assistant', text: j.answer, sources: j.sources, warning: j.warning, assets: j.assets }
            : { id: uid(), role: 'assistant', text: j.error || 'Stocken no pudo responder ahora.', error: true },
        ],
      }));
    } catch {
      set((s) => ({ messages: [...s.messages, { id: uid(), role: 'assistant', text: 'Sin conexión. Revisá tu internet y probá de nuevo.', error: true }] }));
    } finally {
      set({ pending: false });
    }
  },
}));
