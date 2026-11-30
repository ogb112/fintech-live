import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { trendColor } from '@/config/theme';
import { ASSET_BY_ID } from '@/mocks/assets';
import { realtime } from '@/services/realtime/RealtimeManager';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId } from '@/types/market';
import { formatPct } from '@/utils/format';

/** Ticker afectado por la noticia: muestra la variación en vivo y abre el Detalle al tocarlo. */
export function TickerChip({ id }: { id: AssetId }) {
  const meta = ASSET_BY_ID[id];
  const pct = useMarketStore((s) => s.quotes[id]?.changePct);
  useEffect(() => realtime.subscribe([id]), [id]);
  if (!meta) return null;

  const suffix = meta.type === 'CEDEAR' ? ' CED' : meta.type === 'US_STOCK' ? ' US' : '';
  return (
    <Pressable
      onPress={() => router.push(`/asset/${encodeURIComponent(id)}`)}
      hitSlop={4}
      accessibilityRole="link"
      accessibilityLabel={`Ver ${meta.ticker}${suffix}`}
      className="mr-1.5 mt-1.5 flex-row items-center rounded-md bg-surface2 px-2 py-1"
    >
      <Text className="text-[11px] font-bold text-text">
        {meta.ticker}
        <Text className="font-normal text-muted">{suffix}</Text>
      </Text>
      {pct != null && (
        <Text style={{ color: trendColor(pct), fontVariant: ['tabular-nums'] }} className="ml-1 text-[11px] font-semibold">
          {formatPct(pct)}
        </Text>
      )}
    </Pressable>
  );
}
