import { Text, View } from 'react-native';
import { DATA_MODE, IS_LIVE } from '@/config/dataMode';
import { useMarketStore } from '@/store/useMarketStore';

/** Compatibilidad: true mientras TODO es simulado. */
export const IS_SIMULATED = DATA_MODE === 'mock';

/** Aviso fijo en todas las pantallas: qué datos son reales, calculados o simulados en este momento. */
export function DemoBanner() {
  const arLive = useMarketStore((s) => s.arLive);
  if (DATA_MODE === 'ws') return null;

  const real = [arLive && 'acciones AR, CEDEARs y EE. UU. (IOL)', IS_LIVE && 'tiempo real de 6 líderes de EE. UU. (Finnhub)', 'MEP/CCL', 'riesgo país', 'noticias'].filter(Boolean).join(', ');
  const notReal = [!arLive && IS_LIVE && 'CEDEARs: calculados con CCL', !arLive && 'acciones de BYMA simuladas', !IS_LIVE && 'EE. UU. simulado', 'resumen IA de ejemplo']
    .filter(Boolean)
    .join(' · ');
  const anyReal = IS_LIVE || arLive;
  const text = anyReal ? `Real: ${real}. ${notReal.charAt(0).toUpperCase()}${notReal.slice(1)}.` : 'DEMO · Precios y resumen IA simulados (no son cotizaciones reales). Noticias reales de Ámbito e Infobae.';

  return (
    <View
      accessibilityRole="alert"
      className={`flex-row items-center justify-center border-b px-4 py-1.5 ${anyReal ? 'border-sky-500/30 bg-sky-500/10' : 'border-amber-500/30 bg-amber-500/15'}`}
    >
      <Text className={`text-center text-[11px] font-semibold ${anyReal ? 'text-sky-300' : 'text-amber-400'}`}>{text}</Text>
    </View>
  );
}
