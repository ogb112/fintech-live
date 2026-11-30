import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { colors } from '@/config/theme';
import { ASSET_BY_ID } from '@/mocks/assets';
import { useWatchlistStore } from '@/store/useWatchlistStore';

const SUGGESTED = ['CEDEAR:AAPL', 'CEDEAR:SPY', 'BA:GGAL', 'BA:YPFD', 'US:NVDA', 'US:MELI'];

export function EmptyWatchlist() {
  const add = useWatchlistStore((s) => s.add);
  return (
    <View className="items-center px-8 pt-16">
      <Ionicons name="star-outline" size={40} color={colors.muted} />
      <Text className="mt-3 text-center text-base font-semibold text-text">Tu lista está vacía</Text>
      <Text className="mt-1 text-center text-sm text-muted">
        Tocá la estrella en cualquier activo o mantené presionada una fila en Mercados para agregarlo.
      </Text>

      <Text className="mt-8 self-start text-xs font-semibold uppercase tracking-wider text-muted">Sugeridos</Text>
      <View className="mt-2 flex-row flex-wrap gap-2 self-start">
        {SUGGESTED.map((id) => (
          <Pressable key={id} onPress={() => add(id)} className="flex-row items-center rounded-full border border-border bg-surface px-3 py-1.5">
            <Ionicons name="add" size={14} color={colors.accent} />
            <Text className="ml-1 text-xs font-semibold text-text">
              {ASSET_BY_ID[id]?.ticker}
              <Text className="font-normal text-muted"> {ASSET_BY_ID[id]?.type === 'CEDEAR' ? 'CEDEAR' : ASSET_BY_ID[id]?.exchange}</Text>
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => router.navigate('/')} className="mt-8 rounded-xl bg-accent px-5 py-2.5">
        <Text className="font-semibold text-white">Explorar mercados</Text>
      </Pressable>
    </View>
  );
}
