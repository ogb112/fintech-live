import { Text, View } from 'react-native';

/** true mientras la app usa el simulador (cualquier fuente distinta de un feed real). */
export const IS_SIMULATED = process.env.EXPO_PUBLIC_DATA_SOURCE !== 'ws';

/**
 * Aviso fijo en todas las pantallas: los precios, noticias y resúmenes son simulados.
 * Desaparece solo cuando se configura un feed real (EXPO_PUBLIC_DATA_SOURCE=ws).
 */
export function DemoBanner() {
  if (!IS_SIMULATED) return null;
  return (
    <View
      accessibilityRole="alert"
      className="flex-row items-center justify-center border-b border-amber-500/30 bg-amber-500/15 px-4 py-1.5"
    >
      <Text className="text-center text-[11px] font-semibold text-amber-400">
        DEMO · Precios, noticias y resúmenes simulados. No son cotizaciones reales.
      </Text>
    </View>
  );
}
