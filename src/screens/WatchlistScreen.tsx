import { Ionicons } from '@expo/vector-icons';
import { DemoBanner } from '@/components/ui/DemoBanner';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import DraggableFlatList, { ScaleDecorator } from 'react-native-draggable-flatlist';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AssetRow } from '@/components/explorer/AssetRow';
import { MarketStatusStrip } from '@/components/explorer/MarketStatusStrip';
import { ConnectionBanner } from '@/components/ui/ConnectionBanner';
import { EditableRow } from '@/components/watchlist/EditableRow';
import { EmptyWatchlist } from '@/components/watchlist/EmptyWatchlist';
import { WatchlistSummary } from '@/components/watchlist/WatchlistSummary';
import { colors } from '@/config/theme';
import { useConnection } from '@/hooks/useLiveAsset';
import { ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import { useWatchlistStore, type SyncStatus } from '@/store/useWatchlistStore';
import type { AssetId, Quote } from '@/types/market';
import { formatTime } from '@/utils/format';
import { sortWatchlist, type WatchlistSort } from '@/utils/watchlistSort';

const SORTS: { key: WatchlistSort; label: string }[] = [
  { key: 'custom', label: 'Mi orden' },
  { key: 'gainers', label: 'Mayor suba' },
  { key: 'losers', label: 'Mayor baja' },
  { key: 'az', label: 'A-Z' },
];

const SYNC_UI: Record<SyncStatus, { icon: keyof typeof Ionicons.glyphMap; text: string; color: string }> = {
  'local-only': { icon: 'phone-portrait-outline', text: 'Guardada en este dispositivo', color: colors.muted },
  synced: { icon: 'cloud-done-outline', text: 'Sincronizada', color: colors.muted },
  syncing: { icon: 'cloud-upload-outline', text: 'Sincronizando…', color: colors.muted },
  pending: { icon: 'cloud-offline-outline', text: 'Cambios pendientes de sincronizar', color: colors.warn },
  error: { icon: 'alert-circle-outline', text: 'No se pudo sincronizar', color: colors.down },
};

const Separator = () => <View className="ml-[64px] h-px bg-border" />;

/**
 * Watchlist: todos los favoritos con precios en streaming simultáneo.
 * - Vista normal: filas en vivo + resumen + orden por foto de precios.
 * - Edición: arrastrar (≡) para reordenar, botón rojo para quitar.
 */
export function WatchlistScreen() {
  const ids = useWatchlistStore((s) => s.ids);
  const setOrder = useWatchlistStore((s) => s.setOrder);
  const syncStatus = useWatchlistStore((s) => s.syncStatus);
  const connection = useConnection();
  const [editing, setEditing] = useState(false);
  const [sort, setSort] = useState<WatchlistSort>('custom');
  const [snapshot, setSnapshot] = useState<{ at: number; quotes: Record<AssetId, Quote> }>({ at: 0, quotes: {} });

  const applySort = (mode: WatchlistSort) => {
    setSort(mode);
    setSnapshot({ at: Date.now(), quotes: useMarketStore.getState().quotes }); // foto, no suscripción
  };

  const ordered = useMemo(
    () => sortWatchlist(ids, sort, snapshot.quotes, (id) => ASSET_BY_ID[id]?.ticker ?? id),
    [ids, sort, snapshot],
  );

  const toggleEdit = () => {
    if (!editing) setSort('custom'); // reordenar solo tiene sentido sobre "Mi orden"
    setEditing((e) => !e);
  };

  const sync = SYNC_UI[syncStatus];

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <DemoBanner />
      <ConnectionBanner status={connection} />

      <View className="flex-row items-end justify-between px-4 pt-3">
        <View>
          <Text className="text-2xl font-bold text-text">Mi lista</Text>
          <View className="mt-0.5 flex-row items-center">
            <Text className="text-xs text-muted">
              {ids.length} {ids.length === 1 ? 'activo' : 'activos'} ·{' '}
            </Text>
            <Ionicons name={sync.icon} size={12} color={sync.color} />
            <Text style={{ color: sync.color }} className="ml-1 text-xs">
              {sync.text}
            </Text>
          </View>
        </View>
        {ids.length > 0 && (
          <Pressable onPress={toggleEdit} hitSlop={10} accessibilityRole="button">
            <Text className="text-sm font-semibold text-accent">{editing ? 'Listo' : 'Editar'}</Text>
          </Pressable>
        )}
      </View>

      {ids.length === 0 ? (
        <EmptyWatchlist />
      ) : editing ? (
        <DraggableFlatList
          data={ids}
          keyExtractor={(id) => id}
          onDragEnd={({ data, from, to }) => {
            if (from !== to) {
              Haptics.selectionAsync();
              setOrder(data);
            }
          }}
          renderItem={({ item, drag, isActive }) => (
            <ScaleDecorator activeScale={1.03}>
              <EditableRow id={item} drag={drag} isActive={isActive} />
            </ScaleDecorator>
          )}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={
            <Text className="px-4 pb-1 pt-4 text-xs text-muted">Arrastrá desde ≡ para ordenar · botón rojo para quitar.</Text>
          }
          containerStyle={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 32 }}
        />
      ) : (
        <FlatList
          data={ordered}
          keyExtractor={(id) => id}
          renderItem={({ item }) => <AssetRow id={item} />}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={
            <>
              <WatchlistSummary ids={ids} />
              <MarketStatusStrip tab="CEDEAR" />
              <View className="mt-3 flex-row gap-2 px-4">
                {SORTS.map((s) => {
                  const active = s.key === sort;
                  return (
                    <Pressable
                      key={s.key}
                      onPress={() => applySort(s.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`rounded-full border px-3 py-1 ${active ? 'border-accent bg-accent/20' : 'border-border'}`}
                    >
                      <Text className={`text-xs font-semibold ${active ? 'text-text' : 'text-muted'}`}>{s.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {sort !== 'custom' && (
                <Pressable onPress={() => applySort(sort)} className="px-4 pt-2">
                  <Text className="text-[11px] text-muted">
                    Ordenado con precios de las {formatTime(snapshot.at)} · <Text className="text-accent">tocá para actualizar</Text>
                  </Text>
                </Pressable>
              )}
              <View className="h-2" />
            </>
          }
          initialNumToRender={50} // todas las filas montadas → streaming simultáneo de toda la lista
          contentContainerStyle={{ paddingBottom: 32 }}
        />
      )}
    </SafeAreaView>
  );
}
