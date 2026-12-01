import { Ionicons } from '@expo/vector-icons';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AIInsightCard } from '@/components/asset/AIInsightCard';
import { AssetHeader } from '@/components/asset/AssetHeader';
import { OrderBook } from '@/components/asset/OrderBook';
import { RelatedNews } from '@/components/asset/RelatedNews';
import { priceSource } from '@/config/dataMode';
import { StatsGrid } from '@/components/asset/StatsGrid';
import { LiveChart } from '@/components/chart/LiveChart';
import { ConnectionBanner } from '@/components/ui/ConnectionBanner';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { colors } from '@/config/theme';
import { useConnection, useLiveAsset } from '@/hooks/useLiveAsset';
import { useMarketStatus } from '@/hooks/useMarketStatus';
import type { AssetId } from '@/types/market';

/**
 * Pantalla de Detalle del Activo.
 * Flujo de datos:  RealtimeClient (WS/mock) → RealtimeManager (batch 100 ms) → zustand store
 *                  → useLiveAsset (selector por activo) → Header / Chart / Stats se re-renderizan solos.
 */
export function AssetDetailScreen({ id }: { id: AssetId }) {
  const asset = useLiveAsset(id);
  const connection = useConnection();
  const status = useMarketStatus(asset?.exchange ?? 'NYSE');

  if (!asset) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-bg">
        <Text className="text-muted">Activo no encontrado</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <DemoBanner />
      {/* Barra superior */}
      <View className="flex-row items-center justify-between px-4 pb-2">
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Volver">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text className="text-sm font-semibold text-muted">{asset.ticker}</Text>
        <FavoriteButton id={asset.id} ticker={asset.ticker} />
      </View>

      <ConnectionBanner status={connection} />

      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        <AssetHeader asset={asset} />
        <LiveChart
          assetId={asset.id}
          currency={asset.currency}
          lastPrice={asset.quote.price}
          prevClose={asset.quote.prevClose}
          isLive={status.isLive && connection === 'open'}
        />
        {priceSource(asset.id) === 'iol' && <OrderBook asset={asset} />}
        <AIInsightCard asset={asset} />
        <RelatedNews asset={asset} />
        <StatsGrid asset={asset} />
        <Text className="mx-4 mt-6 text-center text-[10px] leading-4 text-muted">
          Datos con fines informativos. Las cotizaciones pueden tener demora según el proveedor.{'\n'}
          Nada de lo que se muestra constituye una recomendación de inversión.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
