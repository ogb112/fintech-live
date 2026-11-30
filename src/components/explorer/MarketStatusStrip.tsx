import { View } from 'react-native';
import { useMarketStatus } from '@/hooks/useMarketStatus';
import { MarketChip } from '../ui/MarketChip';
import type { ExplorerTab } from './CategoryTabs';

/**
 * Estado del mercado de la pestaña activa en chips compactos.
 * En CEDEARs se muestran los dos: BYMA (donde se opera) y Wall Street (donde se mueve el subyacente).
 */
export function MarketStatusStrip({ tab }: { tab: ExplorerTab }) {
  const byma = useMarketStatus('BYMA');
  const ny = useMarketStatus('NYSE');
  return (
    <View className="flex-row flex-wrap gap-2 px-4 pt-3">
      {tab !== 'US_STOCK' && <MarketChip name="BYMA" status={byma} />}
      {tab !== 'AR_STOCK' && <MarketChip name={tab === 'CEDEAR' ? 'Wall Street' : 'NYSE / NASDAQ'} status={ny} />}
    </View>
  );
}
