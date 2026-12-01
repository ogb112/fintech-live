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
import type { Asset, AssetId, Cedear } from '@/types/market';
import { formatRatio } from '@/utils/cedear';
import { formatCompact, formatMoney, formatNumber, formatPct } from '@/utils/format';
import { AssetLogo } from '../ui/AssetLogo';
import { FlashPrice } from '../ui/FlashPrice';
import { Sparkline } from '../ui/Sparkline';

/**
 * Fila de lista con precio en streaming.
 * - Cada fila lee SOLO su cotización del store → un tick re-renderiza una fila, no la lista.
 * - La suscripción al stream vive mientras la fila está montada: FlatList desmonta las filas
 *   fuera de pantalla, así que solo se reciben ticks de lo que el usuario ve (+ un margen).
 */
function AssetRowBase({ id }: { id: AssetId }) {
  const asset = useLiveAsset(id);
  const fav = useIsFavorite(id);
  const arLive = useMarketStore((s) => s.arLive);
  useMarketStore((s) => s.iol[id]); // re-render cuando llega el precio real de IOL
  const toggleFav = useWatchlistStore((s) => s.toggle);
  if (!asset) return null;

  return (
    <Pressable
      onPress={() => router.push(`/asset/${encodeURIComponent(id)}`)}
      // Mantener presionado → agrega / quita de Mi lista
      onLongPress={() => {
        const added = toggleFav(id);
        Haptics.impactAsync(added ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
      }}
      delayLongPress={350}
      className="flex-row items-center px-4 py-3 active:bg-surface"
      accessibilityRole="button"
      accessibilityHint="Mantené presionado para agregar o quitar de Mi lista"
      accessibilityLabel={`${asset.ticker}${fav ? ' (en Mi lista)' : ''}, ${asset.name}, ${formatMoney(asset.quote.price, asset.currency)}, ${formatPct(asset.quote.changePct)}`}
    >
      <AssetLogo id={asset.id} ticker={asset.ticker} size={38} />

      {/* Izquierda: identidad + dato secundario según el tipo */}
      <View className="ml-3 flex-1 pr-2">
        <View className="flex-row items-center">
          <Text className="text-[15px] font-bold text-text">{asset.ticker}</Text>
          {fav && <Ionicons name="star" size={11} color={colors.warn} style={{ marginLeft: 4 }} />}
          {asset.type === 'CEDEAR' && asset.ratio && (
            <View className="ml-1.5 rounded bg-surface2 px-1.5 py-0.5">
              <Text className="text-[10px] font-semibold text-muted">{formatRatio(asset.ratio)}</Text>
            </View>
          )}
          {(IS_LIVE || arLive) && (priceSource(id) === 'sim' || priceSource(id) === 'calc') && (
            <View className={`ml-1.5 rounded px-1.5 py-0.5 ${priceSource(id) === 'sim' ? 'bg-amber-500/15' : 'bg-violet-500/15'}`}>
              <Text className={`text-[9px] font-bold ${priceSource(id) === 'sim' ? 'text-amber-400' : 'text-violet-300'}`}>
                {priceSource(id) === 'sim' ? 'SIMULADO' : 'CALCULADO'}
              </Text>
            </View>
          )}
        </View>
        <Text className="text-xs text-muted" numberOfLines={1}>
          {asset.name}
        </Text>
        <SecondaryLine asset={asset} />
      </View>

      <View className="mr-3">
        <Sparkline id={id} />
      </View>

      {/* Derecha: precio con destello + variación */}
      <View className="items-end">
        <FlashPrice value={asset.quote.price} currency={asset.currency} fontSize={15} align="right" />
        {asset.type === 'CEDEAR' && asset.derived && (
          <Text className="text-[11px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
            US$ {formatNumber(asset.derived.priceUSD)}
          </Text>
        )}
        <ChangePill pct={asset.quote.changePct} />
      </View>
    </Pressable>
  );
}

export const AssetRow = memo(AssetRowBase);

function SecondaryLine({ asset }: { asset: Asset }) {
  const style = { fontVariant: ['tabular-nums' as const] };

  if (asset.type === 'CEDEAR') return <CedearDrivers asset={asset} />;

  if (asset.type === 'US_STOCK') {
    return (
      <Text className="mt-0.5 text-[11px] text-muted" style={style}>
        Vol. {formatCompact(asset.quote.volume)}
      </Text>
    );
  }

  // AR_STOCK → puntas de compra / venta
  const { bid, ask } = asset.quote;
  if (bid == null || ask == null) return null;
  return (
    <Text className="mt-0.5 text-[11px]" style={style}>
      <Text style={{ color: colors.up }}>C {formatNumber(bid)}</Text>
      <Text className="text-muted"> · </Text>
      <Text style={{ color: colors.down }}>V {formatNumber(ask)}</Text>
    </Text>
  );
}

/** Desglose en vivo del movimiento del CEDEAR: cuánto aporta la acción y cuánto el CCL. */
function CedearDrivers({ asset }: { asset: Cedear }) {
  const d = asset.derived;
  if (!d) return null;
  return (
    <Text className="mt-0.5 text-[11px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
      NY <Text style={{ color: trendColor(d.underlyingChangePct) }}>{formatPct(d.underlyingChangePct)}</Text>
      {'  ·  '}CCL <Text style={{ color: trendColor(d.cclChangePct) }}>{formatPct(d.cclChangePct)}</Text>
    </Text>
  );
}

function ChangePill({ pct }: { pct: number }) {
  const c = trendColor(pct);
  return (
    <View style={{ backgroundColor: `${c}26`, minWidth: 70 }} className="mt-1 items-center rounded-md px-1.5 py-0.5">
      <Text style={{ color: c, fontVariant: ['tabular-nums'] }} className="text-xs font-semibold">
        {formatPct(pct)}
      </Text>
    </View>
  );
}
