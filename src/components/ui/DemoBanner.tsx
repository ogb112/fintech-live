import { Text, View } from 'react-native';
import { DATA_MODE } from '@/config/dataMode';

/** Compatibilidad: true mientras TODO es simulado. */
export const IS_SIMULATED = DATA_MODE === 'mock';

/**
 * Aviso fijo en todas las pantallas sobre el origen de los datos.
 * - mock: todo simulado.
 * - live: qué es real, qué es calculado y qué sigue simulado.
 */
export function DemoBanner() {
  if (DATA_MODE === 'ws') return null;
  const text =
    DATA_MODE === 'live'
      ? 'Real: EE. UU. (Finnhub), MEP/CCL, riesgo país y noticias. CEDEARs: calculados con CCL. Acciones de BYMA y resumen IA: simulados.'
      : 'DEMO · Precios y resumen IA simulados (no son cotizaciones reales). Noticias reales de Ámbito e Infobae.';
  return (
    <View
      accessibilityRole="alert"
      className={`flex-row items-center justify-center border-b px-4 py-1.5 ${
        DATA_MODE === 'live' ? 'border-sky-500/30 bg-sky-500/10' : 'border-amber-500/30 bg-amber-500/15'
      }`}
    >
      <Text className={`text-center text-[11px] font-semibold ${DATA_MODE === 'live' ? 'text-sky-300' : 'text-amber-400'}`}>{text}</Text>
    </View>
  );
}
