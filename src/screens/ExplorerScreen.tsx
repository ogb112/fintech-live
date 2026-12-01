import { useMemo, useState } from 'react';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { FlatList, Keyboard, SectionList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AssetRow } from '@/components/explorer/AssetRow';
import { CategoryTabs, TABS, type ExplorerTab } from '@/components/explorer/CategoryTabs';
import { MarketStatusStrip } from '@/components/explorer/MarketStatusStrip';
import { Movers } from '@/components/explorer/Movers';
import { SearchBar } from '@/components/explorer/SearchBar';
import { ConnectionBanner } from '@/components/ui/ConnectionBanner';
import { FxTickerBar } from '@/components/ui/FxTickerBar';
import { useConnection } from '@/hooks/useLiveAsset';
import { ASSETS } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetMeta } from '@/types/market';
import { searchAssets } from '@/utils/search';

const COLUMN_HINT: Record<ExplorerTab, string> = {
  CEDEAR: 'Precio ARS · USD (CCL)',
  US_STOCK: 'Precio USD',
  AR_STOCK: 'Precio ARS',
};

/**
 * Pantalla principal — Explorador de Mercados en Vivo.
 *  - Header fijo con Dólar MEP, CCL y Riesgo País.
 *  - Buscador global: al tipear busca en las 3 categorías a la vez y agrupa por sección
 *    (así "MELI" muestra el CEDEAR y la acción de NASDAQ).
 *  - Sin búsqueda: pestañas CEDEARs / EE. UU. / Argentina.
 */
export function ExplorerScreen() {
  const [tab, setTab] = useState<ExplorerTab>('CEDEAR');
  const [query, setQuery] = useState('');
  const connection = useConnection();
  const searching = query.trim().length > 0;

  const universeVersion = useMarketStore((s) => s.universeVersion);
  const tabData = useMemo(() => ASSETS.filter((a) => a.type === tab), [tab, universeVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const sections = useMemo(
    () =>
      searching
        ? TABS.map((t) => ({ key: t.key, title: t.label, data: searchAssets(ASSETS.filter((a) => a.type === t.key), query).slice(0, 50) })).filter(
            (s) => s.data.length > 0,
          )
        : [],
    [searching, query, universeVersion], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const renderItem = ({ item }: { item: AssetMeta }) => <AssetRow id={item.id} />;
  const keyExtractor = (a: AssetMeta) => a.id;
  const Separator = () => <View className="ml-[64px] h-px bg-border" />;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <DemoBanner />
      {/* Header fijo en tiempo real */}
      <FxTickerBar />
      <ConnectionBanner status={connection} />

      <View className="px-4 pt-3">
        <Text className="text-2xl font-bold text-text">Mercados</Text>
      </View>
      <SearchBar value={query} onChange={setQuery} />

      {searching ? (
        <SectionList
          sections={sections}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          stickySectionHeadersEnabled
          renderSectionHeader={({ section }) => (
            <View className="bg-bg px-4 pb-1.5 pt-4">
              <Text className="text-xs font-semibold uppercase tracking-wider text-muted">
                {section.title} · {section.data.length}
              </Text>
            </View>
          )}
          ListEmptyComponent={
            <View className="items-center px-8 pt-16">
              <Text className="text-center text-sm text-muted">No encontramos activos para “{query.trim()}”.</Text>
              <Text className="mt-1 text-center text-xs text-muted">Probá con el ticker (ej. GGAL) o el nombre de la empresa.</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 32 }}
          windowSize={7}
        />
      ) : (
        <>
          <FlatList
            ListHeaderComponent={
              <>
                <Movers />
                <CategoryTabs
                  value={tab}
                  onChange={(t) => {
                    Keyboard.dismiss();
                    setTab(t);
                  }}
                />
                <MarketStatusStrip tab={tab} />
                <View className="flex-row justify-between px-4 pb-1 pt-3">
                  <Text className="text-[11px] text-muted">{tab === 'CEDEAR' ? 'Activo · NY = acción en Wall Street' : 'Activo · mantené presionado para ★'}</Text>
                  <Text className="text-[11px] text-muted">{tabData.length.toLocaleString('es-AR')} activos · {COLUMN_HINT[tab]}</Text>
                </View>
              </>
            }
            data={tabData}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            ItemSeparatorComponent={Separator}
            initialNumToRender={12}
            windowSize={7} // filas montadas (y suscriptas) ≈ 3 pantallas arriba/abajo
            removeClippedSubviews
            contentContainerStyle={{ paddingBottom: 32 }}
          />
        </>
      )}
    </SafeAreaView>
  );
}
