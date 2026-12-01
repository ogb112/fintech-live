import { Text, View } from 'react-native';
import { trendColor } from '@/config/theme';
import { MARKET_HOURS } from '@/config/markets';
import { priceSource, SOURCE_LABEL } from '@/config/dataMode';
import { useMarketStatus } from '@/hooks/useMarketStatus';
import type { Asset } from '@/types/market';
import { formatPct, formatSigned, formatTime } from '@/utils/format';
import { AssetLogo } from '../ui/AssetLogo';
import { FlashPrice } from '../ui/FlashPrice';
import { LiveBadge } from '../ui/LiveBadge';
import { MarketChip } from '../ui/MarketChip';
import { RangeBar } from './RangeBar';

const TYPE_LABEL = { US_STOCK: 'Acción EE. UU.', AR_STOCK: 'Acción BYMA', CEDEAR: 'CEDEAR' } as const;

export function AssetHeader({ asset }: { asset: Asset }) {
  const status = useMarketStatus(asset.exchange);
  const underlyingStatus = useMarketStatus(asset.type === 'CEDEAR' ? 'NASDAQ' : asset.exchange);
  const { quote } = asset;
  const tz = MARKET_HOURS[asset.exchange].timeZone;

  return (
    <View className="px-4 pt-2">
      <View className="flex-row items-center">
        <AssetLogo id={asset.id} ticker={asset.ticker} size={48} />
        <View className="ml-3 flex-1">
          <Text className="text-lg font-bold text-text" numberOfLines={1}>
            {asset.name}
          </Text>
          <Text className="text-xs text-muted">
            {asset.ticker} · {asset.exchange} · {TYPE_LABEL[asset.type]}
          </Text>
        </View>
        <LiveBadge status={status} />
      </View>

      <View className="mt-4">
        <FlashPrice value={quote.price} currency={asset.currency} />
        <View className="mt-1 flex-row items-center">
          <Text style={{ color: trendColor(quote.change), fontVariant: ['tabular-nums'] }} className="text-base font-semibold">
            {formatSigned(quote.change)} ({formatPct(quote.changePct)})
          </Text>
          <Text className="ml-2 text-xs text-muted">hoy</Text>
        </View>
        <Text className="mt-1 text-[11px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
          Último tick: {formatTime(quote.lastTickAt, tz)} ({asset.exchange === 'BYMA' ? 'hora AR' : 'hora NY'})
        </Text>
        <Text
          className={`mt-1 text-[11px] font-semibold ${
            priceSource(asset.id) === 'live' || priceSource(asset.id) === 'iol' ? 'text-sky-300' : priceSource(asset.id) === 'calc' ? 'text-violet-300' : 'text-amber-400'
          }`}
        >
          {SOURCE_LABEL[priceSource(asset.id)]}
        </Text>

        {/* Para CEDEARs mostramos también el estado de Wall Street: puede estar en pre-market con BYMA abierto */}
        {asset.type === 'CEDEAR' && asset.derived && (
          <View className="mt-2 flex-row items-center">
            <Text className="mr-2 text-[11px] text-muted">
              Subyacente US$ {asset.derived.underlyingPriceUSD.toFixed(2)} ({formatPct(asset.derived.underlyingChangePct)})
            </Text>
            <MarketChip name="Wall Street" status={underlyingStatus} />
          </View>
        )}

        <RangeBar quote={quote} currency={asset.currency} />
      </View>
    </View>
  );
}
