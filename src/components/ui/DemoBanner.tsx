import { Text, View } from 'react-native';
import { DATA_MODE, IS_LIVE } from '@/config/dataMode';
import { useMarketStore } from '@/store/useMarketStore';

/** Compatibilidad: true mientras TODO es simulado. */
export const IS_SIMULATED = DATA_MODE === 'mock';

/** Aviso fijo en todas las pantallas: qué datos son reales, calculados o simulados en este momento. */
export function DemoBanner() {
  const arLive = useMarketStore((s) => s.arLive);
  if (DATA_MODE === 'ws') return null;

  const anyReal = IS_LIVE || arLive;
  const text = anyReal ? 'Precios reales · Solo informativo, no es una recomendación' : 'Modo demo · Los precios son simulados';

  return (
    <View
      accessibilityRole="alert"
      className={`flex-row items-center justify-center border-b px-4 py-1 ${anyReal ? 'border-sky-500/30 bg-sky-500/10' : 'border-amber-500/30 bg-amber-500/15'}`}
    >
      <Text className={`text-center text-[11px] ${anyReal ? 'text-sky-300' : 'text-amber-400'}`}>{text}</Text>
    </View>
  );
}
