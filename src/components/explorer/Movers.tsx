import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { trendColor } from '@/config/theme';
import { ASSETS, ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId } from '@/types/market';
import { formatMoney, formatPct } from '@/utils/format';
import { Sparkline } from '../ui/Sparkline';

/**
 * "Destacados del día": 3 mayores subas y 3 mayores bajas (sin repetir ticker).
 * El ORDEN se calcula al montar (para que las tarjetas no salten); los valores se actualizan en vivo.
 */
export function Movers() {
  const universeVersion = useMarketStore((s) => s.universeVersion);
  const ids = useMemo(() => {
    const { quotes: q, iol } = useMarketStore.getState();
    const seen = new Set<string>();
    // Con miles de activos, se ignoran los que casi no operan o valen centavos (si no, ganan rarezas con +30 %).
    const liquid = (id: AssetId) => {
      if (!iol[id]) return true;
      const { price, volume, changePct } = q[id];
      const ars = ASSET_BY_ID[id]?.currency === 'ARS';
      const traded = price * (Number.isFinite(volume) ? volume : 0);
      return traded >= (ars ? 300_000_000 : 50_000_000) && price >= (ars ? 100 : 5) && Math.abs(changePct) < 25;
    };
    const uniq = [...ASSETS]
      .filter((a) => q[a.id] && q[a.id].price > 0 && liquid(a.id))
      .sort((a, b) => Math.abs(q[b.id].changePct) - Math.abs(q[a.id].changePct))
      .filter((a) => (seen.has(a.ticker) ? false : (seen.add(a.ticker), true)))
      .map((a) => a.id)
      .sort((a, b) => q[b].changePct - q[a].changePct);
    return [...uniq.slice(0, 3), ...uniq.slice(-3).reverse()];
  }, [universeVersion]);

  return (
    <View>
      <View className="flex-row items-baseline justify-between px-4 pt-4">
        <Text className="text-[15px] font-bold text-text">Destacados del día</Text>
        <Text className="text-[11px] text-muted">mayores subas y bajas</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, gap: 10 }}>
        {ids.map((id) => (
          <MoverCard key={id} id={id} />
        ))}
      </ScrollView>
    </View>
  );
}

function MoverCard({ id }: { id: AssetId }) {
  const meta = ASSET_BY_ID[id];
  const q = useMarketStore((s) => s.quotes[id]);
  if (!meta || !q) return null;
  const tag = meta.type === 'CEDEAR' ? 'CEDEAR' : meta.type === 'US_STOCK' ? meta.exchange : 'BYMA';
  return (
    <Pressable
      onPress={() => router.push(`/asset/${encodeURIComponent(id)}`)}
      accessibilityRole="button"
      accessibilityLabel={`${meta.ticker} ${tag}, ${formatPct(q.changePct)}`}
      className="w-[136px] rounded-2xl border border-border bg-surface p-3 active:opacity-80"
    >
      <Text className="text-sm font-bold text-text">{meta.ticker}</Text>
      <Text className="text-[10px] text-muted">{tag}</Text>
      <View className="my-1.5">
        <Sparkline id={id} width={110} height={34} />
      </View>
      <Text className="text-[13px] font-semibold text-text" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
        {formatMoney(q.price, meta.currency)}
      </Text>
      <Text style={{ color: trendColor(q.changePct), fontVariant: ['tabular-nums'] }} className="text-xs font-semibold">
        {formatPct(q.changePct)}
      </Text>
    </Pressable>
  );
}
