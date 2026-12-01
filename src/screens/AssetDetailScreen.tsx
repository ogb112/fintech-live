import { Ionicons } from '@expo/vector-icons';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { router } from 'expo-router';
import { useState } from 'react';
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
import type { Asset, AssetId } from '@/types/market';
import { formatMoney } from '@/utils/format';
import { RangeBar } from '@/components/asset/RangeBar';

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
        <DaySummary asset={asset} />
        <AIInsightCard asset={asset} />
        <RelatedNews asset={asset} />
        <MoreData asset={asset} />
        <Text className="mx-4 mt-6 text-center text-[10px] leading-4 text-muted">
          Datos con fines informativos. Las cotizaciones pueden tener demora según el proveedor.{'\n'}
          Nada de lo que se muestra constituye una recomendación de inversión.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Resumen del día en 4 números fáciles de leer. */
function DaySummary({ asset }: { asset: Asset }) {
  const q = asset.quote;
  const items = [
    { label: 'Abrió en', v: q.open },
    { label: 'Más alto', v: q.high },
    { label: 'Más bajo', v: q.low },
    { label: 'Cerró ayer', v: q.prevClose },
  ].filter((i) => Number.isFinite(i.v) && i.v > 0);
  if (!items.length) return null;
  return (
    <View className="mx-4 mt-5 flex-row flex-wrap rounded-2xl bg-surface px-1 py-3">
      {items.map((i) => (
        <View key={i.label} className="w-1/2 px-3 py-1.5">
          <Text className="text-[12px] text-muted">{i.label}</Text>
          <Text className="mt-0.5 text-[15px] font-semibold text-text" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
            {formatMoney(i.v, asset.currency)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Datos para quien quiere profundizar: rango, puntas, libro de órdenes, CCL y ratio. Cerrado por defecto. */
function MoreData({ asset }: { asset: Asset }) {
  const [open, setOpen] = useState(false);
  return (
    <View className="mt-6">
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="mx-4 flex-row items-center justify-between rounded-2xl bg-surface px-4 py-3.5 active:opacity-80"
      >
        <Text className="text-[15px] font-semibold text-text">{open ? 'Ocultar datos avanzados' : 'Ver datos avanzados'}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open && (
        <View>
          <View className="px-4">
            <RangeBar quote={asset.quote} currency={asset.currency} />
          </View>
          {priceSource(asset.id) === 'iol' && <OrderBook asset={asset} />}
          <StatsGrid asset={asset} />
        </View>
      )}
    </View>
  );
}
