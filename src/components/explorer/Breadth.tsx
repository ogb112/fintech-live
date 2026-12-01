import { Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { colors } from '@/config/theme';
import { ASSETS } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetType } from '@/types/market';

/** "Temperatura" del mercado: cuántos activos de la categoría suben, bajan o no cambian hoy (en vivo). */
export function Breadth({ type }: { type: AssetType }) {
  const { up, down, flat } = useMarketStore(
    useShallow((s) => {
      let up = 0;
      let down = 0;
      let flat = 0;
      for (const a of ASSETS) {
        if (a.type !== type) continue;
        const q = s.quotes[a.id];
        if (!q || !q.price) continue;
        if (q.changePct > 0.05) up++;
        else if (q.changePct < -0.05) down++;
        else flat++;
      }
      return { up, down, flat, v: s.universeVersion };
    }),
  );
  const total = up + down + flat;
  if (!total) return null;
  const pct = (n: number) => Math.round((n / total) * 100);
  return (
    <View className="px-4 pt-2.5" accessibilityLabel={`${up} suben, ${down} bajan, ${flat} sin cambios`}>
      <View className="h-1.5 flex-row overflow-hidden rounded-full bg-surface2">
        <View style={{ flex: up, backgroundColor: colors.up }} />
        <View style={{ flex: flat, backgroundColor: colors.muted }} />
        <View style={{ flex: down, backgroundColor: colors.down }} />
      </View>
      <View className="mt-1 flex-row justify-between">
        <Text className="text-[10px] font-semibold" style={{ color: colors.up }}>
          ▲ {up} suben ({pct(up)}%)
        </Text>
        {flat > 0 && <Text className="text-[10px] text-muted">{flat} sin cambios</Text>}
        <Text className="text-[10px] font-semibold" style={{ color: colors.down }}>
          {down} bajan ({pct(down)}%) ▼
        </Text>
      </View>
    </View>
  );
}
