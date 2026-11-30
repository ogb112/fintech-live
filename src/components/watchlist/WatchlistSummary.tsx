import { Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { colors, trendColor } from '@/config/theme';
import { ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId } from '@/types/market';
import { formatPct } from '@/utils/format';

/**
 * Resumen en vivo de la lista: cuántos suben/bajan y el mejor/peor del día.
 * No mostramos una "variación total" porque mezclar activos en ARS y en USD sin ponderar por tenencia daría un número engañoso.
 */
export function WatchlistSummary({ ids }: { ids: AssetId[] }) {
  const s = useMarketStore(
    useShallow((st) => {
      let up = 0;
      let down = 0;
      let flat = 0;
      let best: AssetId | null = null;
      let worst: AssetId | null = null;
      for (const id of ids) {
        const q = st.quotes[id];
        if (!q) continue;
        if (q.changePct > 0.005) up++;
        else if (q.changePct < -0.005) down++;
        else flat++;
        if (!best || q.changePct > st.quotes[best].changePct) best = id;
        if (!worst || q.changePct < st.quotes[worst].changePct) worst = id;
      }
      return {
        up,
        down,
        flat,
        bestTicker: best ? ASSET_BY_ID[best]?.ticker : '',
        bestPct: best ? st.quotes[best].changePct : 0,
        worstTicker: worst ? ASSET_BY_ID[worst]?.ticker : '',
        worstPct: worst ? st.quotes[worst].changePct : 0,
      };
    }),
  );

  const total = s.up + s.down + s.flat;
  if (!total) return null;

  return (
    <View className="mx-4 mt-3 rounded-2xl border border-border bg-surface p-3">
      {/* Barra de proporción suben / sin cambios / bajan */}
      <View className="h-1.5 flex-row overflow-hidden rounded-full bg-surface2">
        <View style={{ flex: s.up, backgroundColor: colors.up }} />
        <View style={{ flex: s.flat, backgroundColor: colors.muted }} />
        <View style={{ flex: s.down, backgroundColor: colors.down }} />
      </View>

      <View className="mt-2.5 flex-row justify-between">
        <Text className="text-xs text-muted">
          <Text style={{ color: colors.up }} className="font-semibold">{s.up} suben</Text>
          {'  ·  '}
          <Text style={{ color: colors.down }} className="font-semibold">{s.down} bajan</Text>
          {s.flat > 0 ? `  ·  ${s.flat} sin cambios` : ''}
        </Text>
      </View>

      {total > 1 && (
        <View className="mt-1.5 flex-row justify-between">
          <Text className="text-xs text-muted" style={{ fontVariant: ['tabular-nums'] }}>
            Mejor: <Text className="font-semibold text-text">{s.bestTicker}</Text>{' '}
            <Text style={{ color: trendColor(s.bestPct) }}>{formatPct(s.bestPct)}</Text>
          </Text>
          <Text className="text-xs text-muted" style={{ fontVariant: ['tabular-nums'] }}>
            Peor: <Text className="font-semibold text-text">{s.worstTicker}</Text>{' '}
            <Text style={{ color: trendColor(s.worstPct) }}>{formatPct(s.worstPct)}</Text>
          </Text>
        </View>
      )}
    </View>
  );
}
