import { Text, View } from 'react-native';
import { useMarketStatus } from '@/hooks/useMarketStatus';
import { LiveBadge } from '../ui/LiveBadge';
import type { ExplorerTab } from './CategoryTabs';

/**
 * Estado del mercado de la pestaña activa.
 * En CEDEARs se muestran los dos: BYMA (donde se opera) y Wall Street (donde se mueve el subyacente).
 */
export function MarketStatusStrip({ tab }: { tab: ExplorerTab }) {
  const byma = useMarketStatus('BYMA');
  const ny = useMarketStatus('NYSE');

  return (
    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pt-3">
      {tab !== 'US_STOCK' && (
        <View className="flex-row items-center">
          <Text className="mr-1.5 text-[11px] text-muted">BYMA</Text>
          <LiveBadge status={byma} compact />
        </View>
      )}
      {tab !== 'AR_STOCK' && (
        <View className="flex-row items-center">
          <Text className="mr-1.5 text-[11px] text-muted">{tab === 'CEDEAR' ? 'Wall Street' : 'NYSE / NASDAQ'}</Text>
          <LiveBadge status={ny} compact />
        </View>
      )}
    </View>
  );
}
