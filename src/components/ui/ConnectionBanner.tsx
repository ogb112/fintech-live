import { Text, View } from 'react-native';
import type { ConnectionStatus } from '@/types/market';

/** Aviso discreto cuando el stream no está activo (precios potencialmente desactualizados). */
export function ConnectionBanner({ status }: { status: ConnectionStatus }) {
  if (status === 'open') return null;
  const text =
    status === 'reconnecting' ? 'Reconectando… los precios pueden estar demorados' : status === 'connecting' ? 'Conectando al mercado…' : 'Sin conexión en tiempo real';
  return (
    <View className="mx-4 mb-2 rounded-lg bg-amber-500/15 px-3 py-2">
      <Text className="text-xs text-amber-400">{text}</Text>
    </View>
  );
}
