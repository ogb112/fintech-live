import { useMemo, useRef, useState } from 'react';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { FlatList, Keyboard, Pressable, SectionList, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AssetRow } from '@/components/explorer/AssetRow';
import { Breadth } from '@/components/explorer/Breadth';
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

type SortKey = 'volume' | 'gainers' | 'losers' | 'az';
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'volume', label: 'Más operadas' },
  { key: 'gainers', label: 'Mayor suba' },
  { key: 'losers', label: 'Mayor baja' },
  { key: 'az', label: 'A-Z' },
];
/** Fila especial que hace de barra fija (pestañas + orden + amplitud) dentro de la lista. */
const CONTROLS = { id: '__controls__' } as const;
type Item = AssetMeta | typeof CONTROLS;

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
  const [sort, setSort] = useState<SortKey>('volume');
  const [sortStamp, setSortStamp] = useState(0); // tocar el mismo orden lo recalcula con los precios actuales
  const listRef = useRef<FlatList<Item>>(null);
  const [showTop, setShowTop] = useState(false);

  // El orden se calcula con una FOTO de los precios (al cambiar de pestaña/orden o al llegar activos nuevos):
  // si se reordenara con cada tick, las filas saltarían mientras las mirás.
  const tabData = useMemo(() => {
    const q = useMarketStore.getState().quotes;
    const list = ASSETS.filter((a) => a.type === tab && q[a.id]?.price);
    const traded = (a: AssetMeta) => {
      const x = q[a.id];
      return x.price * (Number.isFinite(x.volume) ? x.volume : 0);
    };
    const pct = (a: AssetMeta) => q[a.id].changePct;
    const by: Record<SortKey, (a: AssetMeta, b: AssetMeta) => number> = {
      volume: (a, b) => traded(b) - traded(a),
      gainers: (a, b) => pct(b) - pct(a),
      losers: (a, b) => pct(a) - pct(b),
      az: (a, b) => a.ticker.localeCompare(b.ticker),
    };
    return list.sort(by[sort]);
  }, [tab, sort, sortStamp, universeVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo<Item[]>(() => [CONTROLS, ...tabData], [tabData]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (y > 1400 !== showTop) setShowTop(y > 1400);
  };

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
        <View className="flex-1">
          <FlatList
            ref={listRef}
            ListHeaderComponent={<Movers />}
            data={data}
            stickyHeaderIndices={[1]} // 0 = Destacados (se va con el scroll) · 1 = barra de controles (queda fija)
            keyExtractor={(it) => it.id}
            renderItem={({ item }) =>
              item.id === CONTROLS.id ? (
                <View className="border-b border-border bg-bg pb-2">
                  <CategoryTabs
                    value={tab}
                    onChange={(t) => {
                      Keyboard.dismiss();
                      setTab(t);
                      listRef.current?.scrollToOffset({ offset: 0, animated: false });
                    }}
                  />
                  <View className="flex-row items-center justify-between pr-4">
                    <MarketStatusStrip tab={tab} />
                    <Text className="pt-3 text-[11px] text-muted">{tabData.length.toLocaleString('es-AR')} activos</Text>
                  </View>
                  <Breadth type={tab} />
                  <View className="flex-row gap-2 px-4 pt-2.5">
                    {SORTS.map((o) => {
                      const active = o.key === sort;
                      return (
                        <Pressable
                          key={o.key}
                          onPress={() => {
                            setSort(o.key);
                            setSortStamp((n) => n + 1);
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          className={`rounded-full border px-3 py-1 ${active ? 'border-accent bg-accent/20' : 'border-border'}`}
                        >
                          <Text className={`text-xs font-semibold ${active ? 'text-text' : 'text-muted'}`}>{o.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View className="flex-row justify-between px-4 pt-2">
                    <Text className="text-[10px] text-muted">{tab === 'CEDEAR' ? 'NY = acción en Wall Street' : 'Mantené presionado para ★'}</Text>
                    <Text className="text-[10px] text-muted">{COLUMN_HINT[tab]}</Text>
                  </View>
                </View>
              ) : (
                <AssetRow id={item.id} />
              )
            }
            ItemSeparatorComponent={Separator}
            onScroll={onScroll}
            scrollEventThrottle={200}
            initialNumToRender={14}
            windowSize={7} // filas montadas (y suscriptas) ≈ 3 pantallas arriba/abajo
            contentContainerStyle={{ paddingBottom: 32 }}
          />
          {showTop && (
            <Pressable
              onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
              accessibilityRole="button"
              accessibilityLabel="Volver arriba"
              className="absolute bottom-4 right-4 h-11 w-11 items-center justify-center rounded-full bg-accent shadow-lg"
            >
              <Ionicons name="arrow-up" size={20} color="#fff" />
            </Pressable>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}
