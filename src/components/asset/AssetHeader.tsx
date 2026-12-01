import { Text, View } from 'react-native';
import { trendColor } from '@/config/theme';
import { priceSource, SOURCE_LABEL } from '@/config/dataMode';
import { useMarketStatus } from '@/hooks/useMarketStatus';
import type { Asset } from '@/types/market';
import { formatPct, formatSigned } from '@/utils/format';
import { AssetLogo } from '../ui/AssetLogo';
import { FlashPrice } from '../ui/FlashPrice';
import { LiveBadge } from '../ui/LiveBadge';

const TYPE_LABEL = { US_STOCK: 'Acción de EE. UU.', AR_STOCK: 'Acción argentina', CEDEAR: 'CEDEAR' } as const;

export function AssetHeader({ asset }: { asset: Asset }) {
  const status = useMarketStatus(asset.exchange);
  const { quote } = asset;

  return (
    <View className="px-4 pt-2">
      <View className="flex-row items-center">
        <AssetLogo id={asset.id} ticker={asset.ticker} size={48} />
        <View className="ml-3 flex-1">
          <Text className="text-lg font-bold text-text" numberOfLines={1}>
            {asset.name}
          </Text>
          <Text className="text-xs text-muted">
            {asset.ticker} · {TYPE_LABEL[asset.type]}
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
        {(priceSource(asset.id) === 'sim' || priceSource(asset.id) === 'calc') && (
          <Text className={`mt-1 text-[11px] ${priceSource(asset.id) === 'calc' ? 'text-violet-300' : 'text-amber-400'}`}>{SOURCE_LABEL[priceSource(asset.id)]}</Text>
        )}
      </View>
    </View>
  );
}
