import { Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { colors } from '@/config/theme';
import { useMarketStatus } from '@/hooks/useMarketStatus';
import { ASSETS } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetType } from '@/types/market';

/** Una línea: si el mercado está abierto y cuántos activos suben o bajan hoy, con una barra fina. */
export function Breadth({ type }: { type: AssetType }) {
  const status = useMarketStatus(type === 'US_STOCK' ? 'NYSE' : 'BYMA');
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
  return (
    <View className="px-4 pt-3" accessibilityLabel={`Mercado ${status.isLive ? 'abierto' : 'cerrado'}. Hoy ${up} suben y ${down} bajan`}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center">
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: status.isLive ? colors.up : colors.muted }} />
          <Text className="ml-1.5 text-[12px] text-muted">{status.isLive ? 'Mercado abierto' : 'Mercado cerrado'}</Text>
        </View>
        {total > 0 && (
          <Text className="text-[12px] text-muted">
            Hoy <Text style={{ color: colors.up }}>{up} suben</Text> · <Text style={{ color: colors.down }}>{down} bajan</Text>
          </Text>
        )}
      </View>
      {total > 0 && (
        <View className="mt-2 h-1 flex-row overflow-hidden rounded-full bg-surface2">
          <View style={{ flex: up, backgroundColor: colors.up }} />
          <View style={{ flex: flat }} />
          <View style={{ flex: down, backgroundColor: colors.down }} />
        </View>
      )}
    </View>
  );
}
