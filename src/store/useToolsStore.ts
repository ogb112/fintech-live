import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Comisiones del usuario (se cargan una vez y las usan todas las calculadoras).
 * Los valores iniciales son de EJEMPLO: cada broker cobra distinto; se ajustan en "Mis comisiones".
 */
interface ToolsState {
  commissionPct: number; // comisión del broker, % por operación
  marketFeePct: number; // derechos de mercado, % por operación
  withVat: boolean; // IVA 21 % sobre la comisión
  set: (p: Partial<Pick<ToolsState, 'commissionPct' | 'marketFeePct' | 'withVat'>>) => void;
}

export const useToolsStore = create<ToolsState>()(
  persist(
    (set) => ({
      commissionPct: 0.5,
      marketFeePct: 0.08,
      withVat: true,
      set: (p) => set(p),
    }),
    { name: 'tools-fees', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

/** Costo total por operación como fracción (ej. 0,0069 = 0,69 %). */
export const useFeeRate = () =>
  useToolsStore((s) => (s.commissionPct * (s.withVat ? 1.21 : 1) + s.marketFeePct) / 100);
