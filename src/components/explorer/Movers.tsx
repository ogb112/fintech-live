import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { trendColor } from '@/config/theme';
import { ASSETS, ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId } from '@/types/market';
import { formatMoney, formatPct } from '@/utils/format';
import { AssetLogo } from '../ui/AssetLogo';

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
        <Text className="text-[15px] font-bold text-text">Lo que más se movió hoy</Text>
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
  const tag = meta.type === 'CEDEAR' ? 'CEDEAR' : meta.type === 'US_STOCK' ? 'EE. UU.' : 'Argentina';
  return (
    <Pressable
      onPress={() => router.push(`/asset/${encodeURIComponent(id)}`)}
      accessibilityRole="button"
      accessibilityLabel={`${meta.ticker} ${tag}, ${formatPct(q.changePct)}`}
      className="w-[118px] rounded-2xl bg-surface p-3 active:opacity-80"
    >
      <AssetLogo id={id} ticker={meta.ticker} size={34} />
      <Text className="mt-2 text-sm font-bold text-text">{meta.ticker}</Text>
      <Text className="text-[13px] text-muted" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
        {formatMoney(q.price, meta.currency)}
      </Text>
      <Text style={{ color: trendColor(q.changePct), fontVariant: ['tabular-nums'] }} className="mt-0.5 text-[15px] font-bold">
        {q.changePct > 0 ? '▲ ' : '▼ '}{formatPct(Math.abs(q.changePct)).replace('+', '')}
      </Text>
    </Pressable>
  );
}
