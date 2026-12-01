import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, trendColor } from '@/config/theme';
import { IS_LIVE, priceSource } from '@/config/dataMode';
import { useLiveAsset } from '@/hooks/useLiveAsset';
import { useMarketStore } from '@/store/useMarketStore';
import { useIsFavorite, useWatchlistStore } from '@/store/useWatchlistStore';
import type { AssetId } from '@/types/market';
import { formatMoney, formatPct } from '@/utils/format';
import { AssetLogo } from '../ui/AssetLogo';
import { FlashPrice } from '../ui/FlashPrice';

/**
 * Fila simple: logo · nombre · precio · cuánto cambió hoy.
 * El detalle técnico (puntas, CCL, ratio) vive en la pantalla del activo.
 */
function AssetRowBase({ id }: { id: AssetId }) {
  const asset = useLiveAsset(id);
  const fav = useIsFavorite(id);
  const arLive = useMarketStore((s) => s.arLive);
  useMarketStore((s) => s.iol[id]); // re-render cuando llega el precio real de IOL
  const toggleFav = useWatchlistStore((s) => s.toggle);
  if (!asset) return null;
  const simulated = (IS_LIVE || arLive) && priceSource(id) === 'sim';

  return (
    <Pressable
      onPress={() => router.push(`/asset/${encodeURIComponent(id)}`)}
      onLongPress={() => {
        const added = toggleFav(id);
        Haptics.impactAsync(added ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
      }}
      delayLongPress={350}
      className="flex-row items-center px-4 py-3.5 active:bg-surface"
      accessibilityRole="button"
      accessibilityHint="Mantené presionado para agregar o quitar de Mi lista"
      accessibilityLabel={`${asset.name}, ${formatMoney(asset.quote.price, asset.currency)}, ${formatPct(asset.quote.changePct)} hoy`}
    >
      <AssetLogo id={asset.id} ticker={asset.ticker} size={42} />

      <View className="ml-3 flex-1 pr-3">
        <Text className="text-[15px] font-semibold text-text" numberOfLines={1}>
          {asset.name}
        </Text>
        <View className="mt-0.5 flex-row items-center">
          <Text className="text-[12px] text-muted">{asset.ticker}</Text>
          {fav && <Ionicons name="star" size={11} color={colors.warn} style={{ marginLeft: 5 }} />}
          {simulated && <Text className="ml-2 text-[10px] font-semibold text-amber-400">simulado</Text>}
        </View>
      </View>

      <View className="items-end">
        <FlashPrice value={asset.quote.price} currency={asset.currency} fontSize={15} align="right" />
        <ChangePill pct={asset.quote.changePct} />
      </View>
    </Pressable>
  );
}

export const AssetRow = memo(AssetRowBase);

function ChangePill({ pct }: { pct: number }) {
  const c = trendColor(pct);
  return (
    <View style={{ backgroundColor: `${c}22`, minWidth: 66 }} className="mt-1 items-center rounded-full px-2 py-0.5">
      <Text style={{ color: c, fontVariant: ['tabular-nums'] }} className="text-xs font-semibold">
        {pct > 0 ? '▲ ' : pct < 0 ? '▼ ' : ''}
        {formatPct(Math.abs(pct)).replace('+', '')}
      </Text>
    </View>
  );
}
