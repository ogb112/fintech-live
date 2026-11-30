import { Text, View } from 'react-native';
import { trendColor } from '@/config/theme';
import { useMarketStore } from '@/store/useMarketStore';
import { formatNumber, formatPct } from '@/utils/format';

/** Header fijo de la pantalla principal: Dólar MEP, Dólar CCL y Riesgo País en vivo. */
export function FxTickerBar() {
  const mep = useMarketStore((s) => s.fx.MEP);
  const ccl = useMarketStore((s) => s.fx.CCL);
  const rp = useMarketStore((s) => s.countryRisk);

  const items = [
    mep && { label: 'Dólar MEP', value: `$ ${formatNumber(mep.sell)}`, delta: formatPct(mep.changePct), d: mep.changePct },
    ccl && { label: 'Dólar CCL', value: `$ ${formatNumber(ccl.sell)}`, delta: formatPct(ccl.changePct), d: ccl.changePct },
    { label: 'Riesgo País', value: `${rp.value} pb`, delta: `${rp.change > 0 ? '+' : ''}${rp.change}`, d: -rp.change },
  ].filter(Boolean) as { label: string; value: string; delta: string; d: number }[];

  return (
    <View className="flex-row border-b border-border bg-surface px-2 py-2">
      {items.map((it) => (
        <View key={it.label} className="flex-1 items-center">
          <Text className="text-[10px] uppercase tracking-wider text-muted">{it.label}</Text>
          <Text className="text-sm font-semibold text-text" style={{ fontVariant: ['tabular-nums'] }}>
            {it.value}
          </Text>
          <Text style={{ color: trendColor(it.d), fontVariant: ['tabular-nums'] }} className="text-[10px]">
            {it.delta}
          </Text>
        </View>
      ))}
    </View>
  );
}
