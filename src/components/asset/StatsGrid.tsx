import { Text, View } from 'react-native';
import { trendColor } from '@/config/theme';
import type { Asset } from '@/types/market';
import { formatRatio } from '@/utils/cedear';
import { formatCompact, formatMoney, formatNumber, formatPct } from '@/utils/format';

interface Stat {
  label: string;
  value: string;
  color?: string;
  hint?: string;
}

/** Datos clave en vivo. Se re-renderiza con cada tick (es barato: solo texto). */
export function StatsGrid({ asset }: { asset: Asset }) {
  const { quote: q, currency } = asset;
  const m = (v: number) => formatMoney(v, currency);

  const stats: Stat[] = [];

  if (asset.type === 'CEDEAR') {
    if (asset.ratio) stats.push({ label: 'Ratio de conversión', value: formatRatio(asset.ratio), hint: `${asset.ratio.cedears} CEDEARs = ${asset.ratio.shares} acción` });
    if (asset.derived) {
      const d = asset.derived;
      stats.push(
        { label: 'Precio en USD (CCL)', value: `US$ ${formatNumber(d.priceUSD)}` },
        { label: 'CCL implícito', value: `$ ${formatNumber(d.impliedCCL)}`, hint: `CCL mercado $ ${formatNumber(d.referenceCCL)}` },
        { label: 'Prima / descuento', value: formatPct(d.premiumPct), color: trendColor(-d.premiumPct) },
        { label: 'Precio teórico', value: m(d.theoreticalPriceARS) },
        { label: 'Var. explicada (acción × CCL)', value: formatPct(d.explainedChangePct), color: trendColor(d.explainedChangePct) },
      );
    }
  }

  // Derivados del ratio: si el ratio no se conoce quedan en NaN y no se muestran.
  for (let i = stats.length - 1; i >= 0; i--) if (/NaN/.test(stats[i].value)) stats.splice(i, 1);

  stats.push(
    { label: 'Apertura', value: m(q.open) },
    { label: 'Cierre anterior', value: m(q.prevClose) },
    { label: 'Máximo del día', value: m(q.high) },
    { label: 'Mínimo del día', value: m(q.low) },
    { label: 'Volumen', value: formatCompact(q.volume) },
  );

  if (asset.exchange === 'BYMA' && q.bid != null && q.ask != null) {
    stats.push(
      { label: 'Compra (Bid)', value: m(q.bid), hint: q.bidSize ? `${q.bidSize} nominales` : undefined, color: trendColor(1) },
      { label: 'Venta (Ask)', value: m(q.ask), hint: q.askSize ? `${q.askSize} nominales` : undefined, color: trendColor(-1) },
    );
  }

  stats.push(
    { label: 'P/E Ratio', value: asset.peRatio != null ? formatNumber(asset.peRatio) : '—' },
    { label: 'Dividend Yield', value: asset.dividendYield != null ? `${formatNumber(asset.dividendYield)}%` : '—' },
  );

  return (
    <View className="mx-4 mt-6">
      <Text className="mb-2 text-base font-bold text-text">Datos clave</Text>
      <View className="flex-row flex-wrap rounded-2xl border border-border bg-surface">
        {stats.map((s, i) => (
          <View key={s.label} className={`w-1/2 px-4 py-3 ${i % 2 === 0 ? 'border-r border-border' : ''} ${i >= 2 ? 'border-t border-border' : ''}`}>
            <Text className="text-[11px] text-muted">{s.label}</Text>
            <Text style={{ color: s.color, fontVariant: ['tabular-nums'] }} className="mt-0.5 text-[15px] font-semibold text-text">
              {s.value}
            </Text>
            {s.hint && <Text className="mt-0.5 text-[10px] text-muted">{s.hint}</Text>}
          </View>
        ))}
      </View>
    </View>
  );
}
