import { Ionicons } from '@expo/vector-icons';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NewsCard } from '@/components/news/NewsCard';
import { LiveBadge } from '@/components/ui/LiveBadge';
import { colors } from '@/config/theme';
import { useNow } from '@/hooks/useNow';
import { refreshNews } from '@/services/news/newsService';
import { useNewsStore } from '@/store/useNewsStore';
import type { NewsItem, NewsRegion } from '@/types/market';
import { formatRelative } from '@/utils/format';
import { isNewsNew } from '@/utils/news';

const REGIONS: { key: NewsRegion; label: string }[] = [
  { key: 'AR', label: 'Mercado Local (Argentina)' },
  { key: 'GLOBAL', label: 'Wall Street / Global' },
];

const TOP_THRESHOLD = 80;

/**
 * Feed "Último Momento".
 * Si el usuario está leyendo más abajo, las noticias nuevas NO empujan la lista (perdería el lugar):
 * se acumulan y aparece una píldora "↑ N noticias nuevas" para subir a verlas.
 */
export function NewsScreen() {
  const [region, setRegion] = useState<NewsRegion>('AR');
  const [refreshing, setRefreshing] = useState(false);
  const [frozenAt, setFrozenAt] = useState<number | null>(null); // publishedAt máximo visible al alejarse del tope
  const listRef = useRef<FlatList<NewsItem>>(null);
  const now = useNow(30_000);

  const all = useNewsStore((s) => s.items);
  const feed = useNewsStore((s) => s.source);
  const globalAvailable = useNewsStore((s) => s.globalAvailable);
  const updatedAt = useNewsStore((s) => s.updatedAt);
  const regionItems = useMemo(() => all.filter((n) => n.region === region), [all, region]);

  const visible = useMemo(
    () => (frozenAt == null ? regionItems : regionItems.filter((n) => n.publishedAt <= frozenAt)),
    [regionItems, frozenAt],
  );
  const pending = regionItems.length - visible.length;
  const newCount = regionItems.filter((n) => isNewsNew(n, now)).length;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (y > TOP_THRESHOLD && frozenAt == null) setFrozenAt(regionItems[0]?.publishedAt ?? Date.now());
    else if (y <= TOP_THRESHOLD && frozenAt != null) setFrozenAt(null);
  };

  const showPending = () => {
    setFrozenAt(null);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshNews();
    } finally {
      setRefreshing(false);
    }
  }, []);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <DemoBanner />
      <View className="flex-row items-center justify-between px-4 pt-3">
        <Text className="text-2xl font-bold text-text">Último momento</Text>
        <LiveBadge status={{ exchange: 'BYMA', session: 'OPEN', label: 'En vivo', isLive: true }} />
      </View>

      {/* Selector de región */}
      <View className="mx-4 mt-3 flex-row rounded-xl bg-surface p-1">
        {REGIONS.map((r) => {
          const active = r.key === region;
          return (
            <Pressable
              key={r.key}
              onPress={() => {
                setRegion(r.key);
                setFrozenAt(null);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              className={`flex-1 items-center rounded-lg py-2 ${active ? 'bg-surface2' : ''}`}
            >
              <Text className={`text-xs font-semibold ${active ? 'text-text' : 'text-muted'}`} numberOfLines={1}>
                {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text className="px-4 pt-2 text-[11px] text-muted">
        {feed === 'live'
          ? `${region === 'AR' ? 'Ámbito · Infobae' : 'Finnhub (en inglés)'} · actualizado ${updatedAt ? formatRelative(updatedAt, now) : ''}`
          : feed === 'mock'
            ? 'No pudimos cargar el feed real: mostrando noticias de ejemplo.'
            : 'Cargando noticias…'}
        {newCount > 0 ? ` · ${newCount} de los últimos 15 min` : ''}
      </Text>

      <View className="flex-1">
        <FlatList
          ref={listRef}
          key={region}
          data={visible}
          keyExtractor={(n) => n.id}
          renderItem={({ item }) => <NewsCard item={item} now={now} />}
          extraData={now}
          onScroll={onScroll}
          scrollEventThrottle={100}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.muted} />}
          ListEmptyComponent={
            <Text className="mx-8 mt-16 text-center text-sm text-muted">
              {feed === 'loading'
                ? 'Cargando noticias…'
                : region === 'GLOBAL' && !globalAvailable
                  ? 'Las noticias de Wall Street se activan cuando cargás la clave de Finnhub en Vercel.'
                  : 'No hay noticias por ahora.'}
            </Text>
          }
          contentContainerStyle={{ paddingBottom: 32 }}
          windowSize={7}
        />

        {pending > 0 && (
          <Pressable
            onPress={showPending}
            accessibilityRole="button"
            className="absolute left-0 right-0 top-3 items-center"
          >
            <View className="flex-row items-center rounded-full bg-accent px-3.5 py-1.5 shadow-lg">
              <Ionicons name="arrow-up" size={13} color="#fff" />
              <Text className="ml-1 text-xs font-bold text-white">
                {pending} {pending === 1 ? 'noticia nueva' : 'noticias nuevas'}
              </Text>
            </View>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}
